# frozen_string_literal: true

require "rails_helper"

RSpec.describe Broadcasts::SendService do
  let(:workspace) { Workspace.create!(name: "Send Service Workspace") }
  let(:broadcast) do
    Broadcast.create!(
      workspace: workspace,
      name: "Transactional send",
      subject: "Hello",
      document: { "type" => "doc", "content" => [] },
      status: "draft",
      created_at: Time.current
    )
  end

  before do
    Subscriber.create!(workspace: workspace, email: "reader@example.com", status: "active")
  end

  it "rolls the reservation and send batch back when recipient creation fails" do
    allow(BroadcastRecipient).to receive(:insert_all!).and_raise("recipient insert failed")

    audience = { "type" => "all_active" }
    review = Broadcasts::Review.call(workspace: workspace, broadcast: broadcast, audience: audience)
    expect do
      described_class.call(
        workspace: workspace,
        broadcast: broadcast,
        idempotency_key: "rollback-key",
        audience: audience,
        review_revision: review.revision
      )
    end.to raise_error("recipient insert failed")

    expect(IdempotencyKey.where(workspace: workspace, key: "rollback-key")).not_to exist
    expect(BroadcastSendBatch.where(broadcast: broadcast)).not_to exist
    expect(broadcast.reload).to be_draft
  end
end
