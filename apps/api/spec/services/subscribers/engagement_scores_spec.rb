# frozen_string_literal: true

require "rails_helper"

RSpec.describe Subscribers::EngagementScores do
  let(:workspace) { Workspace.create!(name: "Engagement scores") }
  let(:now) { Time.utc(2026, 11, 12, 12, 0, 0) }

  it "groups engagement in the selected relation with the same inclusive time boundaries" do
    stamps = [
      {}, { last_clicked_at: now - 8.days }, { last_opened_at: now - 31.days },
      { last_opened_at: now - 30.days }, { last_opened_at: now - 7.days },
      { last_clicked_at: now - 7.days, last_opened_at: now - 1.day }
    ]
    stamps.each_with_index do |engagement, index|
      workspace.subscribers.create!(email: "reader-#{index}@example.test", **engagement)
    end
    Workspace.create!(name: "Another engagement workspace").subscribers.create!(
      email: "reader@example.test", last_clicked_at: now
    )

    scores = described_class.new(workspace.subscribers, now: now)
    expect(scores.distribution).to eq(1 => 2, 2 => 1, 3 => 1, 4 => 1, 5 => 1)
    expect(scores.average).to eq(2.67)
  end

  it "keeps empty scores distinguishable from a lowest-score audience" do
    scores = described_class.new(workspace.subscribers, now: now)

    expect(scores.distribution).to eq(1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0)
    expect(scores.average).to be_nil
  end
end
