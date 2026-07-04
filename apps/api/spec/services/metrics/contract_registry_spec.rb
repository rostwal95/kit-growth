# frozen_string_literal: true

require "rails_helper"

RSpec.describe Metrics::ContractRegistry do
  it "loads versioned contracts whose source events are registered" do
    contract = described_class.find("activation.capture_published_24h")

    expect(contract).to include(
      "version" => 1,
      "unit_of_analysis" => "workspace",
      "source_events" => contain_exactly("workspace_created", "capture_published")
    )
  end
end
