# frozen_string_literal: true

require "rails_helper"

RSpec.describe Growth::ScenarioCatalog do
  it "keeps the API and credential-free demo scenario fixtures identical" do
    api_fixture = JSON.parse(Rails.root.join("config/growth_scenarios.json").read)
    web_root = Pathname(ENV.fetch("WEB_APP_ROOT", Rails.root.join("../web").to_s))
    web_fixture = JSON.parse(web_root.join("lib/demo/growthScenarios.json").read)

    expect(api_fixture).to eq(web_fixture)
  end

  it "scales count metrics and transparently recomputes rates and opportunity scores" do
    report = described_class.fetch(key: "new_creator", range: "7d")

    expect(report.dig("overview", "eligible_workspaces")).to eq(30)
    expect(report.dig("funnel", 0, "count")).to eq(30)
    expect(report.dig("funnel", 1, "rate_from_previous")).to eq(0.6333)
    opportunity = report.fetch("opportunities").first
    expected_score = (
      opportunity.fetch("reach") * opportunity.fetch("expected_impact") *
      opportunity.fetch("confidence") / opportunity.fetch("effort")
    ).round(2)
    expect(opportunity.fetch("score")).to eq(expected_score)
  end

  it "rejects unknown scenarios and ranges" do
    expect { described_class.fetch(key: "unknown") }.to raise_error(ArgumentError, /Unknown growth scenario/)
    expect { described_class.fetch(key: "new_creator", range: "forever") }.to raise_error(ArgumentError, /range must be/)
  end
end
