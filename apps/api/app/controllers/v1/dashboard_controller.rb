# frozen_string_literal: true

module V1
  class DashboardController < BaseController
    CONTENT_TYPES = %w[form landing_page].freeze

    def show
      today = Date.current

      render json: {
        data: {
          workspace: workspace_payload,
          revenue: revenue_payload(today),
          subscribers: subscriber_payload(today),
          top_content: top_content_payload(today),
          recent_subscribers: recent_subscribers_payload,
          broadcasts: broadcast_payload,
          email_performance: email_performance_payload(today),
          engagement_scores: engagement_scores_payload
        }
      }
    end

    private

    def workspace_payload
      serialized = CreatorProfileSerializer.call(@workspace)
      profile = serialized[:profile] || {}
      {
        id: serialized[:workspace_id],
        name: serialized[:name],
        handle: serialized[:handle],
        profile_name: profile["display_name"]
      }
    end

    def revenue_payload(today)
      scope = @workspace.purchases
      {
        today_cents: purchase_sum(scope, today.beginning_of_day, today.end_of_day),
        last_7_days_cents: purchase_sum(scope, (today - 6).beginning_of_day, today.end_of_day),
        prev_7_days_cents: purchase_sum(scope, (today - 13).beginning_of_day, (today - 7).end_of_day),
        last_30_days_cents: purchase_sum(scope, (today - 29).beginning_of_day, today.end_of_day),
        prev_30_days_cents: purchase_sum(scope, (today - 59).beginning_of_day, (today - 30).end_of_day),
        total_cents: scope.sum(:amount_cents).to_i,
        currency: primary_currency(scope)
      }
    end

    def purchase_sum(scope, start_time, end_time)
      scope.where(occurred_at: start_time..end_time).sum(:amount_cents).to_i
    end

    def primary_currency(scope)
      counts = scope.where.not(currency: nil).group(:currency).count(:id)
      counts.max_by { |_, count| count }&.first || "USD"
    end

    def subscriber_payload(today)
      today_count = rollup_sum("grow_subscribers", today, today)
      last_7_days = rollup_sum("grow_subscribers", today - 6, today)
      prev_7_days = rollup_sum("grow_subscribers", today - 13, today - 7)
      last_30_days = rollup_sum("grow_subscribers", today - 29, today)
      prev_30_days = rollup_sum("grow_subscribers", today - 59, today - 30)
      total = rollup_sum("grow_subscribers", nil, nil)

      {
        today: today_count,
        last_7_days: last_7_days,
        prev_7_days: prev_7_days,
        last_30_days: last_30_days,
        prev_30_days: prev_30_days,
        total: total
      }
    end

    def rollup_sum(metric, start_date, end_date)
      scope = DailyRollup.where(workspace: @workspace, metric: metric)
      scope = scope.where(day: start_date..end_date) if start_date && end_date
      scope = scope.where(content_type_filter_sql, *content_type_filter_values)
      scope.sum(:value).to_i
    end

    def top_content_payload(today)
      range_start = today - 6
      range_end = today
      prev_start = range_start - 7
      prev_end = range_start - 1

      current_subs = rollup_group_sum("content_subscribers", range_start, range_end)
      prev_subs = rollup_group_sum("content_subscribers", prev_start, prev_end)

      items = []

      @workspace.forms.select(:id, :name, :status, :updated_at).find_each do |form|
        items << build_content_item(
          type: "form",
          record: form,
          current: current_subs[["form", form.id.to_s]] || 0,
          previous: prev_subs[["form", form.id.to_s]] || 0
        )
      end

      @workspace.landing_pages.select(:id, :name, :status, :updated_at).find_each do |page|
        items << build_content_item(
          type: "landing_page",
          record: page,
          current: current_subs[["landing_page", page.id.to_s]] || 0,
          previous: prev_subs[["landing_page", page.id.to_s]] || 0
        )
      end

      items.sort_by { |item| [-item[:subscribers], item[:name].to_s] }.first(5)
    end

    def rollup_group_sum(metric, start_date, end_date)
      scope = DailyRollup.where(workspace: @workspace, metric: metric, day: start_date..end_date)
      scope = scope.where(content_type_filter_sql, *content_type_filter_values)
      scope.group("dimensions ->> 'content_type'", "dimensions ->> 'content_id'")
        .sum(:value)
        .each_with_object({}) do |((type, id), value), acc|
          acc[[type, id]] = value.to_i
        end
    end

    def build_content_item(type:, record:, current:, previous:)
      {
        id: record.id,
        type: type,
        name: record.name,
        status: record.status,
        updated_at: record.updated_at&.iso8601,
        subscribers: current.to_i,
        growth_pct: percent_change(current, previous)
      }
    end

    def percent_change(current, previous)
      prev = previous.to_i
      return nil if prev <= 0

      (((current.to_f - prev) / prev) * 100).round(1)
    end

    def content_type_filter_sql
      clauses = CONTENT_TYPES.map { "dimensions @> ?" }
      "(#{clauses.join(' OR ')})"
    end

    def content_type_filter_values
      CONTENT_TYPES.map { |type| { "content_type" => type }.to_json }
    end

    def recent_subscribers_payload
      @workspace.subscribers.order(created_at: :desc).limit(6).map do |subscriber|
        SubscriberSerializer.call(subscriber)
      end
    end

    def broadcast_payload
      broadcasts = @workspace.broadcasts
        .where(status: %w[sent scheduled sending])
        .order(Arel.sql("COALESCE(sent_at, created_at) DESC"))
        .limit(4)

      ids = broadcasts.map(&:id)
      return [] if ids.empty?

      total_recipients = BroadcastSendBatch.where(broadcast_id: ids).group(:broadcast_id).sum(:total_recipients)
      sent_counts = BroadcastSendBatch.where(broadcast_id: ids).group(:broadcast_id).sum(:sent_count)
      event_counts = broadcast_event_counts(ids)

      broadcasts.map do |broadcast|
        recipients = total_recipients[broadcast.id].to_i
        opens = event_counts.dig(broadcast.id, "email_open").to_i
        clicks = event_counts.dig(broadcast.id, "email_click").to_i

        {
          id: broadcast.id,
          subject: broadcast.subject,
          sent_at: broadcast.sent_at&.iso8601,
          created_at: broadcast.created_at&.iso8601,
          status: broadcast.status,
          recipients: recipients,
          sent_count: sent_counts[broadcast.id].to_i,
          open_rate: rate(opens, recipients),
          click_rate: rate(clicks, recipients),
          click_to_open_rate: rate(clicks, opens)
        }
      end
    end

    def broadcast_event_counts(ids)
      Event.where(
        workspace: @workspace,
        content_type: "broadcast",
        content_id: ids,
        event_type: %w[email_open email_click]
      ).group(:content_id, :event_type).count.each_with_object({}) do |((content_id, event_type), count), acc|
        acc[content_id] ||= {}
        acc[content_id][event_type] = count.to_i
      end
    end

    def email_performance_payload(today)
      start_date = today - 89
      range = start_date.beginning_of_day..today.end_of_day
      broadcasts = @workspace.broadcasts.where(status: "sent", sent_at: range)
      ids = broadcasts.pluck(:id)
      totals = BroadcastSendBatch.where(broadcast_id: ids).sum(:sent_count).to_i

      events = Event.where(
        workspace: @workspace,
        content_type: "broadcast",
        content_id: ids,
        event_type: %w[email_open email_click],
        occurred_at: range
      ).group(:event_type).count

      open_count = events["email_open"].to_i
      click_count = events["email_click"].to_i

      {
        average_open_rate: rate(open_count, totals),
        average_click_rate: rate(click_count, totals),
        total_sent: totals,
        period_days: 90
      }
    end

    def rate(numerator, denominator)
      return nil if denominator.to_i <= 0

      (numerator.to_f / denominator.to_f).round(4)
    end

    def engagement_scores_payload
      scores = Hash.new(0)
      now = Time.current

      @workspace.subscribers.select(:id, :last_clicked_at, :last_opened_at).find_each do |subscriber|
        scores[engagement_score(subscriber, now)] += 1
      end

      (1..5).each { |score| scores[score] ||= 0 }
      scores.transform_keys(&:to_s)
    end

    def engagement_score(subscriber, now)
      return 5 if subscriber.last_clicked_at && subscriber.last_clicked_at >= now - 7.days
      return 4 if subscriber.last_opened_at && subscriber.last_opened_at >= now - 7.days
      return 3 if subscriber.last_opened_at && subscriber.last_opened_at >= now - 30.days
      return 2 if subscriber.last_opened_at.present?

      1
    end
  end
end
