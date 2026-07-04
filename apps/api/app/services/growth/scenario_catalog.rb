# frozen_string_literal: true

require "json"

module Growth
  class ScenarioCatalog
    RANGE_FACTORS = { "7d" => 0.3, "30d" => 1.0, "90d" => 2.4 }.freeze

    class << self
      def keys
        scenarios.keys.freeze
      end

      def fetch(key:, range: "30d")
        scenario = scenarios[key.to_s]
        raise ArgumentError, "Unknown growth scenario: #{key}" unless scenario

        factor = RANGE_FACTORS[range.to_s]
        raise ArgumentError, "range must be one of #{RANGE_FACTORS.keys.join(', ')}" unless factor

        scaled = scenario.deep_dup
        scale_overview!(scaled.fetch("overview"), factor)
        scale_funnel!(scaled.fetch("funnel"), factor)
        scale_cohorts!(scaled.fetch("cohorts"), factor)
        scale_opportunities!(scaled.fetch("opportunities"), factor)
        scaled
      end

      def reset!
        @scenarios = nil
      end

      private

      def scenarios
        @scenarios ||= JSON.parse(Rails.root.join("config/growth_scenarios.json").read).freeze
      end

      def scale_overview!(overview, factor)
        overview["eligible_workspaces"] = scale_count(overview.fetch("eligible_workspaces"), factor)
        overview["monthly_revenue_cents"] = scale_count(overview.fetch("monthly_revenue_cents"), factor)
      end

      def scale_funnel!(funnel, factor)
        previous = nil
        funnel.each do |stage|
          stage["count"] = scale_count(stage.fetch("count"), factor)
          stage["rate_from_previous"] = previous&.positive? ? (stage["count"].to_f / previous).round(4) : 1.0
          stage["dropoff"] = previous ? previous - stage["count"] : 0
          previous = stage["count"]
        end
      end

      def scale_cohorts!(cohorts, factor)
        cohorts.each do |cohort|
          %w[eligible activated week_1_retained week_4_retained].each do |key|
            cohort[key] = scale_count(cohort.fetch(key), factor)
          end
          cohort["activation_rate"] = rate(cohort.fetch("activated"), cohort.fetch("eligible"))
          cohort["week_4_retention_rate"] = rate(cohort.fetch("week_4_retained"), cohort.fetch("activated"))
        end
      end

      def scale_opportunities!(opportunities, factor)
        opportunities.each do |opportunity|
          opportunity["reach"] = scale_count(opportunity.fetch("reach"), factor)
          opportunity["score"] = (
            opportunity.fetch("reach") * opportunity.fetch("expected_impact") *
            opportunity.fetch("confidence") / opportunity.fetch("effort")
          ).round(2)
        end
        opportunities.sort_by! { |opportunity| -opportunity.fetch("score") }
      end

      def scale_count(value, factor)
        (value * factor).round
      end

      def rate(numerator, denominator)
        denominator.positive? ? (numerator.to_f / denominator).round(4) : 0.0
      end
    end
  end
end
