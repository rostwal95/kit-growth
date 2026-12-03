# frozen_string_literal: true

module WelcomeSequenceHealth
  class OperationsReport
    EMPTY = {
      processed_attempt_count: 0, failed_attempt_count: 0, queue_sample_count: 0, queue_p95_ms: nil,
      recovery_count: 0, median_recovery_ms: nil, review_count: 0, median_review_ms: nil,
      open_alert_count: 0, latest_alert: nil
    }.freeze

    def initialize(deliveries, pair:)
      @deliveries = deliveries
      @pair = pair
    end

    def call
      return EMPTY unless @deliveries

      report = EMPTY.merge(attempt_health)
      return report unless @pair

      pair_deliveries = @deliveries.where(@pair)
      report.merge(review_health(pair_deliveries), alert_health(pair_deliveries))
    end

    private

    def attempt_health
      processed, failed, sampled, p95 = attempts_for(@deliveries).where(status: %w[processed failed]).pick(
        Arel.sql("COUNT(*) FILTER (WHERE status = 'processed')"),
        Arel.sql("COUNT(*) FILTER (WHERE status = 'failed')"),
        Arel.sql("COUNT(queue_age_ms)"),
        Arel.sql("percentile_disc(0.95) WITHIN GROUP (ORDER BY queue_age_ms)")
      )
      { processed_attempt_count: processed, failed_attempt_count: failed, queue_sample_count: sampled, queue_p95_ms: p95 }
    end

    def review_health(deliveries)
      count, median = deliveries.where(kind: "repair").where.not(reviewed_at: nil).where.not(reviewed_by_user_id: nil).pick(
        Arel.sql("COUNT(review_duration_ms)"),
        Arel.sql("percentile_cont(0.5) WITHIN GROUP (ORDER BY review_duration_ms)")
      )
      { review_count: count, median_review_ms: median&.round }
    end

    def alert_health(deliveries)
      samples = deliveries.where(kind: "sample_signup", simulation_approved: false)
      opened = first_processed_attempts(samples).pluck(
        Arel.sql("DISTINCT ON (welcome_sequence_delivery_id) welcome_sequence_delivery_id"), :processed_at
      ).to_h
      return { open_alert_count: 0 } if opened.empty?

      closed = closures(deliveries, opened)
      unresolved = opened.reject { |id, _| closed.key?(id) }
      resolved = opened.select { |id, _| closed.key?(id) }
      delays = resolved.map { |id, at| ((closed.fetch(id) - at) * 1_000).round }
      latest_id = unresolved.max_by { |id, at| [at, id] }&.first ||
        resolved.keys.max_by { |id| [closed.fetch(id), id] }
      {
        recovery_count: resolved.size,
        median_recovery_ms: median(delays),
        open_alert_count: unresolved.size,
        latest_alert: {
          receipt_id: latest_id, opened_at: opened.fetch(latest_id).utc.iso8601(3),
          recovered_at: closed[latest_id]&.utc&.iso8601(3)
        }
      }
    end

    def closures(deliveries, opened)
      first_processed_attempts(successful_repairs(deliveries)).joins(:welcome_sequence_delivery).pluck(
        Arel.sql("DISTINCT ON (welcome_sequence_delivery_id) welcome_sequence_deliveries.parent_receipt_id"), :processed_at
      ).each_with_object({}) do |(id, at), closed|
        next unless opened[id] && at >= opened[id]

        closed[id] = [closed[id], at].compact.min
      end
    end

    def successful_repairs(deliveries)
      deliveries.where(kind: "repair").where(<<~SQL.squish)
        (
          lookup_trace->>'result' = 'recovered' AND lookup_trace->>'status' = '200' AND
          reviewed_at IS NOT NULL AND reviewed_by_user_id IS NOT NULL
        ) OR (
          lookup_trace IS NULL AND
          (repair_outcome #> '{after,enrolled_count}') > (repair_outcome #> '{before,enrolled_count}')
        )
      SQL
    end

    def attempts_for(deliveries)
      WelcomeSequenceDeliveryAttempt.where(welcome_sequence_delivery_id: deliveries.select(:id))
    end

    def first_processed_attempts(deliveries)
      attempts_for(deliveries).where(status: "processed").where.not(processed_at: nil)
        .order(:welcome_sequence_delivery_id, :number)
    end

    def median(values)
      return if values.empty?

      sorted = values.sort
      ((sorted[sorted.size / 2] + sorted[(sorted.size - 1) / 2]) / 2.0).round
    end
  end
end
