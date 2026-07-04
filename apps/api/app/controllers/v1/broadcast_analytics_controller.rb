# frozen_string_literal: true

module V1
  class BroadcastAnalyticsController < BaseController
    def index
      range = date_range
      previous_end = range[:start] - 1.day
      previous_start = previous_end - (range[:days] - 1).days

      render json: {
        data: {
          range: {
            start: range[:start].iso8601,
            end: range[:end].iso8601,
            days: range[:days]
          },
          current: summary_for(range[:start], range[:end]),
          previous: summary_for(previous_start, previous_end),
          currency: primary_currency
        }
      }
    end

    def latest
      broadcast = @workspace.broadcasts.where(status: "sent").order(sent_at: :desc).first
      return render json: { data: nil } unless broadcast

      render json: { data: performance_for(broadcast) }
    end

    private

    def date_range
      start_date = parse_date(params[:start]) || (Date.current - 29)
      end_date = parse_date(params[:end]) || Date.current
      if end_date < start_date
        start_date, end_date = end_date, start_date
      end
      days = (end_date - start_date).to_i + 1
      { start: start_date, end: end_date, days: days }
    end

    def parse_date(value)
      return if value.blank?

      Date.parse(value.to_s)
    rescue ArgumentError
      nil
    end

    def summary_for(start_date, end_date)
      range = start_date.beginning_of_day..end_date.end_of_day
      broadcasts = @workspace.broadcasts.where(status: "sent", sent_at: range)
      ids = broadcasts.pluck(:id)
      sent_count = ids.empty? ? 0 : BroadcastSendBatch.where(broadcast_id: ids).sum(:sent_count).to_i

      events = if ids.empty?
        {}
      else
        Event.where(
          workspace: @workspace,
          content_type: "broadcast",
          content_id: ids,
          event_type: %w[email_open email_click],
          occurred_at: range
        ).group(:event_type).count
      end

      open_count = events["email_open"].to_i
      click_count = events["email_click"].to_i

      {
        sent: sent_count,
        open_rate: rate(open_count, sent_count),
        click_rate: rate(click_count, sent_count),
        revenue_cents: revenue_sum(range)
      }
    end

    def performance_for(broadcast)
      sent_count = BroadcastSendBatch.where(broadcast_id: broadcast.id).sum(:sent_count).to_i
      total_recipients = BroadcastSendBatch.where(broadcast_id: broadcast.id).sum(:total_recipients).to_i
      delivered = sent_count.positive? ? sent_count : total_recipients

      events = Event.where(
        workspace: @workspace,
        content_type: "broadcast",
        content_id: broadcast.id,
        event_type: %w[email_open email_click unsubscribe email_unsubscribe unsubscribed]
      ).group(:event_type).count

      {
        id: broadcast.id,
        subject: broadcast.subject,
        sent_at: broadcast.sent_at&.iso8601,
        delivered: delivered,
        opened: events["email_open"].to_i,
        clicked: events["email_click"].to_i,
        unsubscribed: events["unsubscribe"].to_i +
          events["email_unsubscribe"].to_i +
          events["unsubscribed"].to_i
      }
    end

    def revenue_sum(range)
      @workspace.purchases.where(occurred_at: range).sum(:amount_cents).to_i
    end

    def primary_currency
      counts = @workspace.purchases.where.not(currency: nil).group(:currency).count(:id)
      counts.max_by { |_, count| count }&.first || "USD"
    end

    def rate(numerator, denominator)
      return nil if denominator.to_i <= 0

      (numerator.to_f / denominator.to_f).round(4)
    end
  end
end
