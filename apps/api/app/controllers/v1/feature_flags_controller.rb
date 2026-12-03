# frozen_string_literal: true

module V1
  class FeatureFlagsController < BaseController
    before_action :require_platform_operator!, only: :update
    before_action :set_feature_flag

    def show
      render json: { data: flag_payload }
    end

    def update
      if @feature_flag.update(flag_params)
        render json: { data: flag_payload }
      else
        render_validation_errors(@feature_flag)
      end
    end

    private

    def set_feature_flag
      @feature_flag = FeatureFlag.find_by!(key: params[:key])
    end

    def flag_params
      params.permit(:enabled, :kill_switch, rules: {})
    end

    def flag_payload
      evaluation = FeatureFlags::Evaluator.call(key: @feature_flag.key)
      {
        key: @feature_flag.key,
        enabled: @feature_flag.enabled,
        kill_switch: @feature_flag.kill_switch,
        effective: evaluation.enabled,
        reason: evaluation.reason,
        rules: @feature_flag.rules,
        updated_at: @feature_flag.updated_at.utc.iso8601
      }
    end
  end
end
