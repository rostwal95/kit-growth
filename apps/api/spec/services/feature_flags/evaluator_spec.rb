# frozen_string_literal: true

require "rails_helper"

RSpec.describe FeatureFlags::Evaluator do
  it "fails closed when a flag is missing" do
    expect(described_class.call(key: "missing")).to have_attributes(
      enabled: false,
      reason: "flag_missing"
    )
  end

  it "fails closed when a flag is disabled" do
    FeatureFlag.create!(key: "disabled", enabled: false)

    expect(described_class.call(key: "disabled")).to have_attributes(
      enabled: false,
      reason: "flag_disabled"
    )
  end

  it "gives the kill switch precedence over enabled state" do
    FeatureFlag.create!(key: "killed", enabled: true, kill_switch: true)

    expect(described_class.call(key: "killed")).to have_attributes(
      enabled: false,
      reason: "kill_switch_active"
    )
  end
end
