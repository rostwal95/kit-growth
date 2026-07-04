# frozen_string_literal: true

require "rails_helper"

RSpec.describe BroadcastSendBatchJob do
  let(:workspace) { Workspace.create!(name: "Delivery Workspace") }
  let(:broadcast) do
    Broadcast.create!(
      workspace: workspace,
      name: "Delivery",
      subject: "Hello",
      document: { "type" => "doc", "content" => [{ "type" => "paragraph" }] },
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
end
