# frozen_string_literal: true

require "rails_helper"

RSpec.describe BroadcastSendBatchJob do
  include ActiveSupport::Testing::TimeHelpers

  let(:workspace) { Workspace.create!(name: "Delivery Workspace") }
  let(:broadcast) do
    Broadcast.create!(
      workspace: workspace,
      name: "Delivery",
      subject: "Hello",
      document: { "type" => "doc", "content" => [{
        "type" => "paragraph", "content" => [
          { "type" => "text", "text" => "<A & B>", "marks" => [{ "type" => "bold" }] },
          { "type" => "text", "text" => "safe label",
            "marks" => [{ "type" => "link", "attrs" => { "href" => "javascript:alert(1)" } }] }
        ]
      }] },
      status: "sending",
      created_at: Time.current
    )
  end
  let(:subscriber) { Subscriber.create!(workspace: workspace, email: "reader@example.com", status: "active") }
  let(:send_batch) do
    BroadcastSendBatch.create!(
      workspace: workspace,
      broadcast: broadcast,
      audience: { "type" => "all_active" },
      status: "queued",
      total_recipients: 1,
      sent_count: 0,
      failed_count: 0,
      created_at: Time.current
    )
  end

  before do
    ActionMailer::Base.deliveries.clear
    BroadcastRecipient.create!(
      send_batch: send_batch,
      subscriber: subscriber,
      email: subscriber.email,
      status: "queued",
      created_at: Time.current
    )
  end

  it "does not redeliver or double-count a completed batch on retry" do
    2.times { described_class.perform_now(send_batch.id) }

    expect(ActionMailer::Base.deliveries.length).to eq(1)
    expect(send_batch.reload).to have_attributes(status: "sent", sent_count: 1, failed_count: 0)
    expect(send_batch.broadcast_recipients.first).to have_attributes(status: "sent")
    expect(broadcast.reload).to be_sent
  end

  it "waits for the approved time and uses the frozen message at delivery" do
    send_time = 2.hours.from_now
    BroadcastSendBatch.where(id: send_batch.id).update_all(run_at: send_time)
    broadcast.update!(status: "scheduled", scheduled_for: send_time)
    broadcast.update_columns(subject: "Changed subject", from_email: "changed@example.test",
      document: { "type" => "doc", "content" => ["changed content"] })

    described_class.perform_now(send_batch.id)
    expect(ActionMailer::Base.deliveries).to be_empty
    expect(send_batch.reload.status).to eq("queued")
    travel_to(send_time + 1.second) { described_class.perform_now(send_batch.id) }

    message = ActionMailer::Base.deliveries.sole
    expect(message.subject).to eq("Hello")
    expect(message.from).not_to include("changed@example.test")
    expect(message.body.decoded).to include("<p><strong>&lt;A &amp; B&gt;</strong>safe label</p>")
    expect(message.body.decoded).to include("100 Sample Lane", "http://localhost:3001/v1/unsubscribe?token=")
    expect(message.body.decoded).not_to include("changed content", "javascript:")
    expect(message["List-Unsubscribe-Post"]).to be_nil
    expect(send_batch.reload.status).to eq("sent")
  end

  it "checks consent and the approved address immediately before sending" do
    changed = workspace.subscribers.create!(email: "changed@example.test")
    send_batch.broadcast_recipients.create!(subscriber: changed, email: changed.email, status: "queued", created_at: Time.current)
    send_batch.update!(total_recipients: 2)
    subscriber.update!(status: "unsubscribed")
    changed.update!(email: "different-reader@example.test")
    workspace.subscribers.create!(email: "late@example.test")

    described_class.perform_now(send_batch.id)
    expect(ActionMailer::Base.deliveries).to be_empty
    expect(send_batch.reload).to have_attributes(status: "failed", sent_count: 0, failed_count: 0, skipped_count: 2)
    expect(send_batch.broadcast_recipients.pluck(:status)).to eq(%w[skipped skipped])
  end

  it "recovers a stale batch without repeating an uncertain recipient attempt" do
    stale = 10.minutes.ago
    send_batch.update!(status: "sending", processing_started_at: stale, processing_token: SecureRandom.uuid,
      total_recipients: 2)
    send_batch.broadcast_recipients.sole.update!(status: "sending", delivery_started_at: stale)
    remaining = workspace.subscribers.create!(email: "remaining@example.test")
    send_batch.broadcast_recipients.create!(subscriber: remaining, email: remaining.email, status: "queued",
      created_at: Time.current)

    2.times { described_class.perform_now(send_batch.id) }
    expect(ActionMailer::Base.deliveries.map(&:to)).to eq([["remaining@example.test"]])
    expect(send_batch.reload).to have_attributes(status: "failed", sent_count: 1, failed_count: 1, skipped_count: 0)
    expect(send_batch.broadcast_recipients.find_by!(subscriber: subscriber).status).to eq("uncertain")
  end

  it "retries a confirmed connection refusal after the backoff and preserves the approved message" do
    delivery = instance_double(ActionMailer::MessageDelivery)
    attempts = 0
    allow(BroadcastMailer).to receive(:broadcast_email).and_wrap_original do |original, **arguments|
      attempts += 1
      attempts == 1 ? delivery : original.call(**arguments)
    end
    allow(delivery).to receive(:deliver_now).and_raise(Errno::ECONNREFUSED)

    described_class.perform_now(send_batch.id)
    expect(send_batch.reload).to have_attributes(status: "queued", next_attempt_at: be > Time.current)
    expect(send_batch.broadcast_recipients.sole).to have_attributes(status: "queued", delivery_attempts: 1)
    described_class.perform_now(send_batch.id)
    expect(attempts).to eq(1)

    travel_to(send_batch.next_attempt_at + 1.second) { described_class.perform_now(send_batch.id) }
    expect(ActionMailer::Base.deliveries.sole.subject).to eq("Hello")
    expect(send_batch.reload).to have_attributes(status: "sent", sent_count: 1, failed_count: 0)
    expect(send_batch.broadcast_recipients.sole).to have_attributes(status: "sent", delivery_attempts: 2)
  end

  it "stops after three connection failures and keeps ambiguous handoffs out of the retry queue" do
    delivery = instance_double(ActionMailer::MessageDelivery)
    allow(BroadcastMailer).to receive(:broadcast_email).and_return(delivery)
    allow(delivery).to receive(:deliver_now).and_raise(Errno::ECONNREFUSED)

    now = Time.current.change(usec: 0) + 1.second
    [0, 6, 37, 90].each do |seconds|
      travel_to(now + seconds.seconds) { described_class.perform_now(send_batch.id) }
    end
    expect(delivery).to have_received(:deliver_now).exactly(3).times
    expect(send_batch.broadcast_recipients.sole).to have_attributes(status: "failed", delivery_attempts: 3)
    expect(send_batch.reload).to have_attributes(status: "failed", next_attempt_at: nil)
  end

  it "does not retry an ambiguous handoff exception" do
    delivery = instance_double(ActionMailer::MessageDelivery, deliver_now: nil)
    allow(BroadcastMailer).to receive(:broadcast_email).and_return(delivery)
    allow(delivery).to receive(:deliver_now).and_raise(IOError)

    2.times { described_class.perform_now(send_batch.id) }
    expect(delivery).to have_received(:deliver_now).once
    expect(send_batch.broadcast_recipients.sole).to have_attributes(status: "uncertain", delivery_attempts: 1)
    expect(send_batch.reload).to have_attributes(status: "failed", next_attempt_at: nil)
  end

  it "suppresses a definitive invalid recipient while preserving other subscribers on temporary or policy rejection" do
    temporarily_unavailable = workspace.subscribers.create!(email: "retry@example.test")
    policy_rejection = workspace.subscribers.create!(email: "policy@example.test")
    [temporarily_unavailable, policy_rejection].each do |reader|
      send_batch.broadcast_recipients.create!(subscriber: reader, email: reader.email, status: "queued", created_at: Time.current)
    end
    send_batch.update!(total_recipients: 3)
    dispositions = { subscriber.id => :bounce, temporarily_unavailable.id => :retry, policy_rejection.id => :fail }
    allow(BroadcastMailer).to receive(:broadcast_email) do |recipient:, **|
      delivery = instance_double(ActionMailer::MessageDelivery)
      failure = Broadcasts::SmtpDelivery::Failure.new(disposition: dispositions.fetch(recipient.subscriber_id), stage: :recipient)
      allow(delivery).to receive(:deliver_now).and_raise(failure)
      delivery
    end

    described_class.perform_now(send_batch.id)
    expect(subscriber.reload).to be_bounced
    expect(temporarily_unavailable.reload).to be_active
    expect(policy_rejection.reload).to be_active
    expect(send_batch.broadcast_recipients.pluck(:subscriber_id, :status).to_h).to eq(
      subscriber.id => "failed", temporarily_unavailable.id => "queued", policy_rejection.id => "failed"
    )
    expect(send_batch.reload).to have_attributes(status: "queued", failed_count: 2)
  end

  it "rediscovers an unqueued due batch and throttles overlapping dispatch scans" do
    previous_adapter = ActiveJob::Base.queue_adapter
    ActiveJob::Base.queue_adapter = :test
    send_batch
    expect { Broadcasts::DispatchDue.call }.to have_enqueued_job(described_class).with(send_batch.id).once
    expect { Broadcasts::DispatchDue.call }.not_to have_enqueued_job(described_class)
    expect(send_batch.reload.last_enqueued_at).to be_present
  ensure
    ActiveJob::Base.queue_adapter = previous_adapter
  end
end
