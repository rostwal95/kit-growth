# frozen_string_literal: true

module Subscribers
  class EngagementScores
    SCORE_SQL = <<~SQL.squish.freeze
      CASE
        WHEN subscribers.last_clicked_at >= ? THEN 5
        WHEN subscribers.last_opened_at >= ? THEN 4
        WHEN subscribers.last_opened_at >= ? THEN 3
        WHEN subscribers.last_opened_at IS NOT NULL THEN 2
        ELSE 1
      END
    SQL

    def initialize(subscribers, now: Time.current)
      @subscribers = subscribers
      @now = now
    end

    def distribution
      @distribution ||= begin
        week_ago = @now - 7.days
        score_sql = Subscriber.sanitize_sql_array([SCORE_SQL, week_ago, week_ago, @now - 30.days])
        counts = @subscribers.except(:select, :order).group(Arel.sql(score_sql)).count
        (1..5).index_with(0).merge(counts.transform_keys(&:to_i))
      end
    end

    def average
      total = distribution.values.sum
      return if total.zero?

      weighted = distribution.sum { |score, count| score * count }
      weighted.fdiv(total).round(2)
    end
  end
end
