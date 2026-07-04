# frozen_string_literal: true

require "rails_helper"

RSpec.describe KitApi::LiveClient do
  it "fails closed without explicit enablement and credentials" do
    client = described_class.new(api_key: nil, enabled: false)

    expect { client.account }.to raise_error(KitApi::LiveModeDisabled)
    expect { client.list_forms }.to raise_error(KitApi::LiveModeDisabled)
  end

  it "still refuses egress because this build intentionally has no live transport" do
    client = described_class.new(api_key: "test-only", enabled: true)

    expect { client.list_subscribers }.to raise_error(
      KitApi::LiveModeDisabled,
      /transport is intentionally absent/
    )
  end
end
