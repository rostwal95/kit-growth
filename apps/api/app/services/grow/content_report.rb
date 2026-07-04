# frozen_string_literal: true

module Grow
  class ContentReport
    DEFAULT_RANGE_DAYS = 30
    ITEM_RANGE_DAYS = 90

    def self.call(workspace:, type:, start_date:, end_date:)
      new(workspace: workspace, type: type, start_date: start_date, end_date: end_date).call
    end

    def initialize(workspace:, type:, start_date:, end_date:)
      @workspace = workspace
      @type = normalize_type(type)
      @start_date = start_date
      @end_date = end_date
    end

    def call
      {
        range: {
          start: @start_date.iso8601,
          end: @end_date.iso8601,
          days: (@end_date - @start_date).to_i + 1
        },
        totals: build_totals,
        series: build_series,
        items: build_items
      }
    end

    private

    def normalize_type(value)
      normalized = value.to_s.strip.downcase
      return "form" if normalized == "form"
      return "landing_page" if normalized == "landing_page"

      nil
    end

    def content_types
      @type ? [@type] : %w[form landing_page]
    end

    def build_totals
      {
        today: rollup_sum(metric: "grow_subscribers", start_date: @end_date, end_date: @end_date),
        last_7_days: rollup_sum(metric: "grow_subscribers", start_date: @end_date - 6, end_date: @end_date),
        last_30_days: rollup_sum(metric: "grow_subscribers", start_date: @end_date - 29, end_date: @end_date),
        total: rollup_sum(metric: "grow_subscribers")
      }
    end

    def build_series
      subscribers_by_day = rollups_by_day(metric: "grow_subscribers", start_date: @start_date, end_date: @end_date)
      visitors_by_day = rollups_by_day(metric: "grow_visitors", start_date: @start_date, end_date: @end_date)

      (@start_date..@end_date).map do |day|
        {
          day: day.iso8601,
          subscribers: subscribers_by_day.fetch(day, 0),
          visitors: visitors_by_day.fetch(day, 0)
        }
      end
    end

    def build_items
      item_range_start = @end_date - (ITEM_RANGE_DAYS - 1)

      items = []
      items.concat(form_items(item_range_start))
      items.concat(landing_page_items(item_range_start))

      items.sort_by { |item| item[:updated_at] || "" }.reverse
    end

    def form_items(item_range_start)
      return [] if @type == "landing_page"

      @workspace.forms.map do |form|
        build_item(
          record: form,
          content_type: "form",
          range_start: item_range_start,
          range_end: @end_date
        )
      end
    end

    def landing_page_items(item_range_start)
      return [] if @type == "form"

      @workspace.landing_pages.map do |page|
        build_item(
          record: page,
          content_type: "landing_page",
          range_start: item_range_start,
          range_end: @end_date
        )
      end
    end

    def build_item(record:, content_type:, range_start:, range_end:)
      subscribers = rollup_sum(
        metric: "content_subscribers",
        start_date: range_start,
        end_date: range_end,
        dimensions: { "content_type" => content_type, "content_id" => record.id }
      )

      visitors = rollup_sum(
        metric: "content_visitors",
        start_date: range_start,
        end_date: range_end,
        dimensions: { "content_type" => content_type, "content_id" => record.id }
      )

      {
        id: record.id,
        type: content_type,
        name: record.name,
        status: record.status,
        display_mode: record.respond_to?(:display_mode) ? record.display_mode : nil,
        updated_at: record.updated_at&.iso8601,
        subscribers: subscribers,
        visitors: visitors,
        conversion_rate: visitors.positive? ? ((subscribers.to_f / visitors) * 100).round(2) : 0.0
      }
    end

    def rollup_sum(metric:, start_date: nil, end_date: nil, dimensions: nil)
      scope = DailyRollup.where(workspace: @workspace, metric: metric)
      scope = scope.where(day: start_date..end_date) if start_date && end_date

      if dimensions
        scope = scope.where("dimensions @> ?", dimensions.to_json)
      elsif content_types.any?
        scope = scope.where(content_type_filter_sql, *content_type_filter_values)
      end

      scope.sum(:value).to_i
    end

    def rollups_by_day(metric:, start_date:, end_date:)
      scope = DailyRollup.where(workspace: @workspace, metric: metric, day: start_date..end_date)
      scope = scope.where(content_type_filter_sql, *content_type_filter_values)

      scope.each_with_object(Hash.new(0)) do |row, acc|
        acc[row.day] += row.value.to_i
      end
    end

    def content_type_filter_sql
      clauses = content_types.map { "dimensions @> ?" }
      "(#{clauses.join(' OR ')})"
    end

    def content_type_filter_values
      content_types.map { |type| { "content_type" => type }.to_json }
    end
  end
end
