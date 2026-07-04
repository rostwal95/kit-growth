# frozen_string_literal: true

require "rails_helper"

RSpec.describe Segments::SegmentQueryBuilder do
  let(:workspace) { Workspace.create!(name: "Segment Workspace", handle: "segment-workspace") }
  let!(:alice) do
    Subscriber.create!(
      workspace: workspace,
      email: "alice@example.com",
      first_name: "Alice",
      custom_fields: { "location" => "Berlin" },
      created_at: 2.days.ago
    )
  end
  let!(:bob) do
    Subscriber.create!(
      workspace: workspace,
      email: "bob@example.com",
      first_name: "Bob",
      custom_fields: { "location" => "Boston" },
      created_at: 30.days.ago
    )
  end

  def matching_ids(rules)
    described_class.call(
      scope: workspace.subscribers.all,
      workspace: workspace,
      rules: rules
    ).distinct.pluck(:id)
  end

  it "combines case-insensitive text and JSON location rules" do
    rules = {
      op: "and",
      children: [
        { field: "email", operator: "contains", value: "ALICE" },
        { field: "location", operator: "starts_with", value: "ber" }
      ]
    }

    expect(matching_ids(rules)).to eq([alice.id])
  end

  it "filters allowed date fields without interpolating column names" do
    rules = {
      op: "and",
      children: [
        { field: "created_at", operator: "gte", value: 7.days.ago.iso8601 }
      ]
    }

    expect(matching_ids(rules)).to eq([alice.id])
  end

  it "resolves active tags inside the current workspace" do
    tag = Tag.create!(workspace: workspace, name: "Customer")
    SubscriberTag.create!(subscriber: bob, tag: tag)
    rules = {
      op: "and",
      children: [
        { field: "tag", operator: "equals", value: "customer" }
      ]
    }

    expect(matching_ids(rules)).to eq([bob.id])
  end
end
