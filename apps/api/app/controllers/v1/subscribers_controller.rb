# frozen_string_literal: true

require "csv"

module V1
  class SubscribersController < BaseController
    DEFAULT_RANGE_DAYS = 30
    MAX_RANGE_DAYS = 365

    before_action :set_subscriber, only: %i[show update destroy]

    def index
      subscribers = filtered_subscribers(@workspace.subscribers)
      return if performed?
      subscribers = subscribers.order(created_at: :desc)

      total = subscribers.count
      pagination = pagination_params
      subscribers = subscribers.limit(pagination[:limit]).offset(pagination[:offset])
      metrics = subscriber_metrics(subscribers)

      render json: {
        data: subscribers.map do |subscriber|
          SubscriberSerializer.call(subscriber).merge(metrics.fetch(subscriber.id, {}))
        end,
        meta: {
          total: total,
          page: pagination[:page],
          per_page: pagination[:limit]
        }
      }
    end

    def show
      render json: { data: SubscriberSerializer.call(@subscriber) }
    end

    def create
      email = normalized_email
      if email.blank?
        return render_error(code: "invalid_email", message: "Email is required", status: :bad_request)
      end

      subscriber = @workspace.subscribers.find_or_initialize_by(email: email)
      created = subscriber.new_record?
      subscriber.assign_attributes(subscriber_params)

      if subscriber.save
        render json: {
          data: SubscriberSerializer.call(subscriber),
          meta: { created: created }
        }, status: created ? :created : :ok
      else
        render_validation_errors(subscriber)
      end
    end

    def update
      if @subscriber.update(subscriber_params)
        render json: { data: SubscriberSerializer.call(@subscriber) }
      else
        render_validation_errors(@subscriber)
      end
    end

    def destroy
      @subscriber.destroy
      head :no_content
    end

    def analytics
      start_date, end_date = parse_date_range
      return if performed?

      series, totals = build_analytics(start_date, end_date)

      render json: {
        data: {
          range: {
            start: start_date.iso8601,
            end: end_date.iso8601,
            days: (end_date - start_date).to_i + 1
          },
          totals: totals,
          series: series
        }
      }
    end

    def export
      subscribers = filtered_subscribers(@workspace.subscribers)
      return if performed?

      subscribers = subscribers.order(created_at: :desc)

      csv = CSV.generate(headers: true) do |rows|
        rows << ["Email", "First name", "Last name", "Status", "Created at"]
        subscribers.find_each do |subscriber|
          rows << [
            subscriber.email,
            subscriber.first_name,
            subscriber.last_name,
            subscriber.status,
            subscriber.created_at&.iso8601
          ]
        end
      end

      send_data csv,
                filename: "subscribers-#{Time.current.strftime('%Y%m%d')}.csv",
                type: "text/csv"
    end

    def import
      rows = parse_import_rows
      return if performed?

      results = { created: 0, updated: 0, invalid: 0 }

      rows.each do |row|
        email = normalize_email_from_row(row)
        next if email.blank?

        subscriber = @workspace.subscribers.find_or_initialize_by(email: email)
        created = subscriber.new_record?
        subscriber.assign_attributes(import_attributes_from_row(row))

        if subscriber.save
          results[created ? :created : :updated] += 1
        else
          results[:invalid] += 1
        end
      end

      render json: { data: results }
    end

    def bulk
      action_type = params[:bulk_action].presence || params[:action_type].presence
      subscriber_ids = Array(params[:subscriber_ids] || params[:ids]).map(&:to_s).uniq

      if action_type.blank?
        return render_error(code: "missing_action", message: "bulk_action is required", status: :bad_request)
      end

      if subscriber_ids.empty?
        return render_error(code: "missing_subscribers", message: "subscriber_ids are required", status: :bad_request)
      end

      subscribers = @workspace.subscribers.where(id: subscriber_ids)

      case action_type
      when "unsubscribe"
        updated = subscribers.update_all(status: "unsubscribed", updated_at: Time.current)
        render json: { data: { updated: updated, action: action_type } }
      when "resubscribe"
        updated = subscribers.update_all(status: "active", updated_at: Time.current)
        render json: { data: { updated: updated, action: action_type } }
      when "delete"
        deleted = subscribers.destroy_all.size
        render json: { data: { deleted: deleted, action: action_type } }
      when "tag"
        tag = find_tag
        return if performed?

        now = Time.current
        rows = subscribers.pluck(:id).map do |subscriber_id|
          { subscriber_id: subscriber_id, tag_id: tag.id, created_at: now }
        end
        SubscriberTag.insert_all(rows, unique_by: %i[subscriber_id tag_id]) if rows.any?
        render json: { data: { updated: rows.length, action: action_type } }
      when "untag"
        tag = find_tag
        return if performed?

        removed = SubscriberTag.where(tag_id: tag.id, subscriber_id: subscribers.select(:id)).delete_all
        render json: { data: { deleted: removed, action: action_type } }
      else
        render_error(code: "invalid_action", message: "bulk_action is invalid", status: :bad_request)
      end
    end

    private

    def set_subscriber
      @subscriber = @workspace.subscribers.find(params[:id])
    end

    def filtered_subscribers(scope)
      scope = filter_by_status(scope)
      return scope if performed?
      scope = filter_by_query(scope)
      scope = filter_by_created_at(scope)
      scope = filter_by_source(scope)
      return scope if performed?

      scope
    end

    def filter_by_status(scope)
      status = params[:status].to_s.strip
      return scope if status.empty?

      normalized = status.downcase
      if Subscriber.respond_to?(:statuses) && !Subscriber.statuses.key?(normalized)
        render_error(code: "invalid_status", message: "Status is invalid", status: :bad_request)
        return scope.none
      end
      scope.where(status: normalized)
    end

    def filter_by_query(scope)
      query = params[:q].to_s.strip
      return scope if query.empty?

      sanitized = ActiveRecord::Base.sanitize_sql_like(query)
      scope.where(
        "subscribers.email ILIKE :query OR subscribers.first_name ILIKE :query OR subscribers.last_name ILIKE :query",
        query: "%#{sanitized}%"
      )
    end

    def filter_by_created_at(scope)
      from = params[:created_from].presence
      to = params[:created_to].presence
      return scope if from.blank? && to.blank?

      start_date = from ? Time.iso8601(from) : nil
      end_date = to ? Time.iso8601(to) : nil

      if start_date && end_date && end_date < start_date
        render_error(code: "invalid_date_range", message: "created_to must be after created_from", status: :bad_request)
        return scope.none
      end

      if start_date && end_date
        scope.where(created_at: start_date..end_date)
      elsif start_date
        scope.where("created_at >= ?", start_date)
      else
        scope.where("created_at <= ?", end_date)
      end
    rescue ArgumentError
      render_error(code: "invalid_date", message: "created_from/created_to are invalid", status: :bad_request)
      scope.none
    end

    def filter_by_source(scope)
      source_type = params[:source_type].to_s.strip
      source_id = params[:source_id].to_s.strip
      return scope if source_type.blank? || source_id.blank?

      case source_type
      when "form"
        scope.joins(:form_submissions).where(form_submissions: { form_id: source_id })
      when "landing_page"
        scope.joins(:form_submissions).where(form_submissions: { landing_page_id: source_id })
      else
        render_error(code: "invalid_source", message: "source_type is invalid", status: :bad_request)
        scope.none
      end
    end

    def parse_date_range
      end_date = params[:end].present? ? Date.iso8601(params[:end]) : Date.current
      start_date = params[:start].present? ? Date.iso8601(params[:start]) : end_date - (DEFAULT_RANGE_DAYS - 1)

      if start_date > end_date
        render_error(code: "invalid_date_range", message: "start must be before end", status: :bad_request)
        return [nil, nil]
      end

      if (end_date - start_date).to_i >= MAX_RANGE_DAYS
        render_error(code: "date_range_too_large", message: "date range exceeds #{MAX_RANGE_DAYS} days", status: :bad_request)
        return [nil, nil]
      end

      [start_date, end_date]
    rescue ArgumentError
      render_error(code: "invalid_date", message: "start/end are invalid", status: :bad_request)
      [nil, nil]
    end

    def build_analytics(start_date, end_date)
      range = start_date.beginning_of_day..end_date.end_of_day
      subscribers_scope = @workspace.subscribers

      new_by_day = count_by_day(subscribers_scope.where(created_at: range), "created_at")
      unsub_by_day = count_by_day(subscribers_scope.where(status: "unsubscribed", updated_at: range), "updated_at")
      bounced_by_day = count_by_day(subscribers_scope.where(status: "bounced", updated_at: range), "updated_at")

      events_scope = Event.where(workspace: @workspace, event_type: %w[email_open email_click], occurred_at: range)
      opens_by_day = count_by_day(events_scope.where(event_type: "email_open"), "occurred_at")
      clicks_by_day = count_by_day(events_scope.where(event_type: "email_click"), "occurred_at")

      send_batches = BroadcastSendBatch.where(workspace: @workspace, created_at: range)
      sent_by_day = sum_by_day(send_batches, "created_at", :sent_count)
      failed_by_day = sum_by_day(send_batches, "created_at", :failed_count)

      purchases_scope = @workspace.purchases.where(occurred_at: range)
      purchases_by_day = count_by_day(purchases_scope, "occurred_at")
      revenue_by_day = sum_by_day(purchases_scope, "occurred_at", :amount_cents)
      refunds_scope = purchases_scope.where("amount_cents < 0")
      refunds_total = refunds_scope.count
      refunded_cents = refunds_scope.sum(:amount_cents).abs.to_i

      base_total = subscribers_scope.where("created_at < ?", start_date.beginning_of_day).count
      running_total = base_total

      series = (start_date..end_date).map do |day|
        new_subs = new_by_day[day].to_i
        unsubscribes = unsub_by_day[day].to_i
        net_new = new_subs - unsubscribes
        running_total += new_subs

        {
          day: day.iso8601,
          new_subscribers: new_subs,
          unsubscribes: unsubscribes,
          net_new: net_new,
          total_subscribers: running_total,
          opens: opens_by_day[day].to_i,
          clicks: clicks_by_day[day].to_i,
          emails_sent: sent_by_day[day].to_i,
          failed: failed_by_day[day].to_i,
          purchases: purchases_by_day[day].to_i,
          revenue_cents: revenue_by_day[day].to_i,
          bounces: bounced_by_day[day].to_i
        }
      end

      status_counts = subscribers_scope.group(:status).count
      total_subscribers = status_counts.values.sum

      opens_total = opens_by_day.values.sum
      clicks_total = clicks_by_day.values.sum
      emails_sent_total = sent_by_day.values.sum
      purchases_total = purchases_by_day.values.sum
      revenue_total = revenue_by_day.values.sum
      new_total = new_by_day.values.sum
      unsub_total = unsub_by_day.values.sum

      engaged_subscribers = Event.where(
        workspace: @workspace,
        event_type: %w[email_open email_click],
        occurred_at: range
      ).distinct.count(:subscriber_id)

      customers = purchases_scope.where.not(subscriber_id: nil).distinct.count(:subscriber_id)
      never_engaged = subscribers_scope.where(last_opened_at: nil, last_clicked_at: nil).count
      survey_responses = subscribers_scope.where(status: "unsubscribed")
        .where("custom_fields ? :key", key: "unsubscribe_reason").count
      avg_engagement = average_engagement_score

      today = end_date

      totals = {
        total_subscribers: total_subscribers,
        active_subscribers: status_counts["active"].to_i,
        unsubscribed_subscribers: status_counts["unsubscribed"].to_i,
        bounced_subscribers: status_counts["bounced"].to_i,
        new_subscribers: new_total,
        unsubscribes: unsub_total,
        emails_sent: emails_sent_total,
        opens: opens_total,
        clicks: clicks_total,
        open_rate: rate(opens_total, emails_sent_total),
        click_rate: rate(clicks_total, emails_sent_total),
        unsubscribe_rate: rate(unsub_total, total_subscribers),
        engaged_subscribers: engaged_subscribers,
        customers: customers,
        never_engaged: never_engaged,
        average_engagement_score: avg_engagement,
        revenue_cents: revenue_total,
        purchases: purchases_total,
        refunds: refunds_total,
        refunded_cents: refunded_cents,
        survey_responses: survey_responses,
        avg_order_value_cents: purchases_total.positive? ? (revenue_total.to_f / purchases_total).round : nil,
        revenue_per_subscriber_cents: total_subscribers.positive? ? (revenue_total.to_f / total_subscribers).round : nil,
        earliest_subscriber_at: subscribers_scope.order(created_at: :asc).limit(1).pick(:created_at)&.iso8601,
        today: {
          new_subscribers: new_by_day[today].to_i,
          unsubscribes: unsub_by_day[today].to_i,
          revenue_cents: revenue_by_day[today].to_i,
          purchases: purchases_by_day[today].to_i
        }
      }

      [series, totals]
    end

    def count_by_day(scope, column)
      date_column = Arel::Nodes::NamedFunction.new("DATE", [scope.klass.arel_table[column]])
      scope.group(date_column).count.each_with_object(Hash.new(0)) do |(day, count), acc|
        acc[day.to_date] = count.to_i
      end
    end

    def sum_by_day(scope, column, sum_column)
      date_column = Arel::Nodes::NamedFunction.new("DATE", [scope.klass.arel_table[column]])
      scope.group(date_column).sum(sum_column).each_with_object(Hash.new(0)) do |(day, total), acc|
        acc[day.to_date] = total.to_i
      end
    end

    def subscriber_metrics(subscribers)
      ids = subscribers.map(&:id)
      return {} if ids.empty?

      sent_counts = BroadcastRecipient.joins(:send_batch)
        .where(subscriber_id: ids, broadcast_send_batches: { workspace_id: @workspace.id })
        .group(:subscriber_id)
        .count

      event_counts = Event.where(
        subscriber_id: ids,
        workspace: @workspace,
        event_type: %w[email_open email_click]
      ).group(:subscriber_id, :event_type).count

      ids.each_with_object({}) do |subscriber_id, acc|
        sent = sent_counts[subscriber_id].to_i
        opens = event_counts[[subscriber_id, "email_open"]].to_i
        clicks = event_counts[[subscriber_id, "email_click"]].to_i
        acc[subscriber_id] = {
          sent_count: sent,
          open_count: opens,
          click_count: clicks,
          open_rate: rate(opens, sent),
          click_rate: rate(clicks, sent)
        }
      end
    end

    def parse_import_rows
      if params[:file].present?
        content = params[:file].read.to_s
        CSV.parse(content, headers: true)
      elsif params[:subscribers].present?
        Array(params[:subscribers]).map { |row| row.to_h }
      else
        render_error(code: "missing_file", message: "file or subscribers payload required", status: :bad_request)
        []
      end
    end

    def normalize_email_from_row(row)
      raw = row.is_a?(CSV::Row) ? row.to_h : row
      email = raw["email"] || raw[:email] || raw["Email"]
      return "" if email.blank?

      email.to_s.strip.downcase
    end

    def import_attributes_from_row(row)
      raw = row.is_a?(CSV::Row) ? row.to_h : row
      attrs = {
        first_name: raw["first_name"] || raw["First name"] || raw[:first_name],
        last_name: raw["last_name"] || raw["Last name"] || raw[:last_name],
        status: raw["status"] || raw[:status],
        signup_source: "import"
      }.compact

      name = raw["name"] || raw["Name"] || raw[:name]
      if name.present? && attrs[:first_name].blank? && attrs[:last_name].blank?
        parts = name.to_s.strip.split(/\s+/, 2)
        attrs[:first_name] = parts[0] if parts[0].present?
        attrs[:last_name] = parts[1] if parts[1].present?
      end

      if attrs[:status].present?
        attrs[:status] = attrs[:status].to_s.strip.downcase
      end

      attrs
    end

    def find_tag
      tag_id = params[:tag_id].presence
      return render_error(code: "missing_tag", message: "tag_id is required", status: :bad_request) if tag_id.blank?

      tag = @workspace.tags.find_by(id: tag_id)
      return render_error(code: "tag_not_found", message: "tag not found", status: :not_found) if tag.nil?

      tag
    end

    def average_engagement_score
      now = Time.current
      scores = Hash.new(0)

      @workspace.subscribers.select(:id, :last_clicked_at, :last_opened_at).find_each do |subscriber|
        scores[engagement_score(subscriber, now)] += 1
      end

      total = scores.values.sum
      return nil if total.zero?

      weighted = scores.sum { |score, count| score * count }
      (weighted.to_f / total).round(2)
    end

    def engagement_score(subscriber, now)
      return 5 if subscriber.last_clicked_at && subscriber.last_clicked_at >= now - 7.days
      return 4 if subscriber.last_opened_at && subscriber.last_opened_at >= now - 7.days
      return 3 if subscriber.last_opened_at && subscriber.last_opened_at >= now - 30.days
      return 2 if subscriber.last_opened_at.present?

      1
    end

    def rate(numerator, denominator)
      return nil if denominator.to_i <= 0

      (numerator.to_f / denominator.to_f).round(4)
    end

    def subscriber_params
      permitted = [
        :first_name,
        :last_name,
        :status,
        :signup_source,
        { custom_fields: {}, utm: {} }
      ]

      if params.key?(:subscriber)
        base_params = params.require(:subscriber).permit(permitted + [:email, :name])
      else
        base_params = params.permit(permitted + [:email, :name])
      end

      email = normalized_email
      base_params[:email] = email if email.present?
      if base_params[:status].present?
        base_params[:status] = base_params[:status].to_s.strip.downcase
      end
      assign_name_fields(base_params)
      base_params
    end

    def normalized_email
      email = params.dig(:subscriber, :email) || params[:email]
      return "" if email.nil?

      email.to_s.strip.downcase
    end

    def assign_name_fields(base_params)
      name = base_params.delete(:name)
      return if name.blank?

      parts = name.to_s.strip.split(/\s+/, 2)
      base_params[:first_name] = parts[0] if parts[0].present?
      base_params[:last_name] = parts[1] if parts[1].present?
    end
  end
end
