# frozen_string_literal: true

require "csv"

module V1
  class SubscribersController < BaseController
    DEFAULT_RANGE_DAYS = 30
    MAX_RANGE_DAYS = 365
    MAX_BULK_IDS = 500
    EXPORT_COLUMNS = ["Email", "First name", "Last name", "Status", "Created at"].freeze
    ESCAPED_COLUMNS_HEADER = "Escaped cells"
    FORMULA_PREFIX = /\A(?:[\u0000-\u0020]*[=+@-]|[\t\r\n])/

    before_action :require_workspace_admin!, only: :destroy
    before_action :set_subscriber, only: %i[show update destroy]

    def index
      subscribers = filtered_subscribers(@workspace.subscribers)
      return if performed?
      subscribers = subscribers.order(created_at: :desc, id: :desc)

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

      subscriber, created, saved = save_subscriber(email, subscriber_params)
      if saved
        render json: {
          data: SubscriberSerializer.call(subscriber),
          meta: { created: created }
        }, status: created ? :created : :ok
      else
        render_validation_errors(subscriber)
      end
    end

    def update
      if @subscriber.save_contact(subscriber_params)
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

      send_file_headers!(filename: "subscribers-#{Time.current.strftime('%Y%m%d')}.csv", type: "text/csv")
      response.headers["Cache-Control"] = "private, no-store"
      response.headers["X-Accel-Buffering"] = "no"
      self.response_body = Enumerator.new do |stream|
        stream << CSV.generate_line(EXPORT_COLUMNS + [ESCAPED_COLUMNS_HEADER])
        subscribers.find_each(cursor: %i[created_at id], order: %i[desc desc]) do |subscriber|
          cells = [
            subscriber.email,
            subscriber.first_name,
            subscriber.last_name,
            subscriber.status,
            subscriber.created_at&.iso8601
          ]
          escaped = []
          values = cells.each_with_index.map do |value, index|
            next value unless value&.match?(FORMULA_PREFIX)

            escaped << EXPORT_COLUMNS.fetch(index)
            "'#{value}"
          end
          stream << CSV.generate_line(values + [escaped.join("|").presence])
        end
      end
    end

    def import
      rows = parse_import_rows
      return if performed?

      results = { created: 0, updated: 0, invalid: 0 }

      rows.each do |row|
        email = normalize_email_from_row(row)
        next if email.blank?

        _, created, saved = save_subscriber(email, import_attributes_from_row(row))
        if saved
          results[created ? :created : :updated] += 1
        else
          results[:invalid] += 1
        end
      end

      render json: { data: results }
    end

    def bulk
      action_type = params[:bulk_action].presence || params[:action_type].presence
      subscriber_ids = Array(params[:subscriber_ids] || params[:ids])

      if action_type.blank?
        return render_error(code: "missing_action", message: "bulk_action is required", status: :bad_request)
      end

      if subscriber_ids.empty?
        return render_error(code: "missing_subscribers", message: "subscriber_ids are required", status: :bad_request)
      end

      if subscriber_ids.length > MAX_BULK_IDS
        return render_error(code: "too_many_subscribers", message: "Select no more than #{MAX_BULK_IDS} subscribers", status: :bad_request)
      end

      subscribers = @workspace.subscribers.where(id: subscriber_ids.map(&:to_s).uniq)

      case action_type
      when "unsubscribe"
        now = Time.current
        updated = subscribers.where(status: %w[active pending_confirmation]).update_all(
          status: "unsubscribed", unsubscribed_at: now, updated_at: now
        )
        render json: { data: { updated: updated, action: action_type } }
      when "resubscribe"
        require_workspace_admin!
        return if performed?

        updated = 0
        subscribers.where(status: %w[unsubscribed pending_confirmation], complained_at: nil).find_each do |subscriber|
          subscriber.with_lock do
            next unless subscriber.unsubscribed? && subscriber.complained_at.nil?

            subscriber.update!(
              status: "pending_confirmation", confirmation_requested_at: nil,
              confirmed_at: nil, confirmation_submission_id: nil
            )
            updated += 1
          end
          Captures::Consent.request_confirmation(subscriber) if subscriber.pending_confirmation?
        end
        render json: { data: { updated: updated, action: action_type } }
      when "delete"
        require_workspace_admin!
        return if performed?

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

    def save_subscriber(email, attributes)
      scope = @workspace.subscribers
      subscriber = scope.find_by(email: email)
      unless subscriber
        subscriber = scope.create_or_find_by!(email: email) do |record|
          record.assign_attributes(attributes.except(:email, "email"))
        end
        return [subscriber, true, true] if subscriber.previously_new_record?
      end

      [subscriber, false, subscriber.save_contact(attributes)]
    rescue ActiveRecord::RecordInvalid => error
      [error.record, false, false]
    end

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

      if params[:never_engaged] == "true"
        scope = scope.where(last_opened_at: nil, last_clicked_at: nil)
      end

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
      unsub_by_day = count_by_day(subscribers_scope.where(unsubscribed_at: range), "unsubscribed_at")
      bounced_by_day = count_by_day(subscribers_scope.where(bounced_at: range), "bounced_at")

      events_scope = Event.where(workspace: @workspace, event_type: %w[email_open email_click], occurred_at: range)
      engagement_by_day = events_scope.group(date_column(events_scope, "occurred_at"), :event_type).count
        .to_h { |(day, event_type), count| [[day.to_date, event_type], count] }

      deliveries = BroadcastRecipient.joins(:send_batch)
        .where(broadcast_send_batches: { workspace_id: @workspace.id })
      sent_by_day = count_by_day(deliveries.where(status: "sent", delivered_at: range), "delivered_at")
      failed_by_day = count_by_day(deliveries.where(status: "failed", delivery_started_at: range), "delivery_started_at")

      purchases_scope = @workspace.purchases.where(occurred_at: range)
      purchase_day = date_column(purchases_scope, "occurred_at")
      purchase_summaries = purchases_scope.group(purchase_day).pluck(
        purchase_day,
        Arel.sql("COUNT(*)"),
        Arel.sql("SUM(amount_cents)"),
        Arel.sql("COUNT(*) FILTER (WHERE amount_cents < 0)"),
        Arel.sql("SUM(amount_cents) FILTER (WHERE amount_cents < 0)")
      ).to_h { |day, *summary| [day.to_date, summary] }

      base_total = subscribers_scope.where("created_at < ?", start_date.beginning_of_day).count
      running_total = base_total

      series = (start_date..end_date).map do |day|
        new_subs = new_by_day[day].to_i
        unsubscribes = unsub_by_day[day].to_i
        net_new = new_subs - unsubscribes
        running_total += new_subs
        purchase_count, revenue = purchase_summaries[day]

        {
          day: day.iso8601,
          new_subscribers: new_subs,
          unsubscribes: unsubscribes,
          net_new: net_new,
          total_subscribers: running_total,
          opens: engagement_by_day[[day, "email_open"]].to_i,
          clicks: engagement_by_day[[day, "email_click"]].to_i,
          emails_sent: sent_by_day[day].to_i,
          failed: failed_by_day[day].to_i,
          purchases: purchase_count.to_i,
          revenue_cents: revenue.to_i,
          bounces: bounced_by_day[day].to_i
        }
      end

      status_summaries = subscribers_scope.group(:status).pluck(
        :status,
        Arel.sql("COUNT(*)"),
        Arel.sql("COUNT(*) FILTER (WHERE last_opened_at IS NULL AND last_clicked_at IS NULL)"),
        Arel.sql("COUNT(*) FILTER (WHERE status = 'unsubscribed' AND jsonb_exists(custom_fields, 'unsubscribe_reason'))")
      )
      status_counts = status_summaries.to_h { |status, count, _never, _survey| [status, count] }
      total_subscribers = status_counts.values.sum

      opens_total = series.sum { |entry| entry[:opens] }
      clicks_total = series.sum { |entry| entry[:clicks] }
      emails_sent_total = sent_by_day.values.sum
      purchases_total = series.sum { |entry| entry[:purchases] }
      revenue_total = series.sum { |entry| entry[:revenue_cents] }
      new_total = new_by_day.values.sum
      unsub_total = unsub_by_day.values.sum

      engaged_subscribers = events_scope.distinct.count(:subscriber_id)
      customers = purchases_scope.distinct.count(:subscriber_id)
      avg_engagement = Subscribers::EngagementScores.new(subscribers_scope, now: Time.current).average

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
        never_engaged: status_summaries.sum { |_, _, never, _| never },
        average_engagement_score: avg_engagement,
        revenue_cents: revenue_total,
        purchases: purchases_total,
        refunds: purchase_summaries.values.sum { |_, _, count, _| count.to_i },
        refunded_cents: purchase_summaries.values.sum { |_, _, _, amount| amount.to_i }.abs,
        survey_responses: status_summaries.sum { |_, _, _, survey| survey },
        avg_order_value_cents: purchases_total.positive? ? (revenue_total.to_f / purchases_total).round : nil,
        revenue_per_subscriber_cents: total_subscribers.positive? ? (revenue_total.to_f / total_subscribers).round : nil,
        earliest_subscriber_at: subscribers_scope.order(created_at: :asc).limit(1).pick(:created_at)&.iso8601,
        today: {
          new_subscribers: new_by_day[today].to_i,
          unsubscribes: unsub_by_day[today].to_i,
          revenue_cents: series.last.fetch(:revenue_cents),
          purchases: series.last.fetch(:purchases)
        }
      }

      [series, totals]
    end

    def count_by_day(scope, column)
      scope.group(date_column(scope, column)).count.each_with_object(Hash.new(0)) do |(day, count), acc|
        acc[day.to_date] = count.to_i
      end
    end

    def date_column(scope, column)
      Arel::Nodes::NamedFunction.new("DATE", [scope.klass.arel_table[column]])
    end

    def subscriber_metrics(subscribers)
      ids = subscribers.map(&:id)
      return {} if ids.empty?

      sent_counts = BroadcastRecipient.joins(:send_batch)
        .where(subscriber_id: ids, status: "sent", broadcast_send_batches: { workspace_id: @workspace.id })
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
        CSV.parse(content, headers: true).map do |row|
          fields = row.to_h
          columns = fields.fetch(ESCAPED_COLUMNS_HEADER, "").to_s.split("|") & EXPORT_COLUMNS
          columns.each do |column|
            cell = fields[column]
            next unless cell&.start_with?("'")

            unescaped = cell.delete_prefix("'")
            fields[column] = unescaped if unescaped.match?(FORMULA_PREFIX)
          end
          fields
        end
      elsif params[:subscribers].is_a?(Array)
        params[:subscribers].filter_map do |row|
          if row.is_a?(ActionController::Parameters)
            row.permit(:email, :name, :first_name, :last_name, :status, "Email", "Name", "First name", "Last name").to_h
          end
        end
      else
        render_error(code: "missing_file", message: "file or subscribers payload required", status: :bad_request)
        []
      end
    rescue CSV::MalformedCSVError
      render_error(code: "invalid_csv", message: "The CSV file could not be read", status: :unprocessable_content)
      []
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
