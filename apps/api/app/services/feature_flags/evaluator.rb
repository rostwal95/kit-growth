# frozen_string_literal: true

module FeatureFlags
  class Evaluator
    Result = Data.define(:enabled, :reason, :flag)

    def self.call(key:)
      flag = FeatureFlag.find_by(key: key)
      return Result.new(enabled: false, reason: "flag_missing", flag: nil) unless flag
      return Result.new(enabled: false, reason: "kill_switch_active", flag: flag) if flag.kill_switch?
      return Result.new(enabled: false, reason: "flag_disabled", flag: flag) unless flag.enabled?

      Result.new(enabled: true, reason: nil, flag: flag)
    end
  end
end
