# frozen_string_literal: true

module V1
  class FormsController < BaseController
    skip_before_action :authenticate_api_user!, :set_workspace, only: :public_show
    before_action :set_form, only: %i[show update destroy publish unpublish reports]

    def index
      forms = @workspace.forms
      forms = filter_by_status(forms)
      return if performed?
      forms = filter_by_query(forms)
      return if performed?
      forms = forms.order(updated_at: :desc)

      total = forms.count
      pagination = pagination_params
      forms = forms.limit(pagination[:limit]).offset(pagination[:offset])

      render json: {
        data: forms.map { |form| FormSerializer.call(form) },
        meta: {
          total: total,
          page: pagination[:page],
          per_page: pagination[:limit]
        }
      }
    end

    def show
      render json: { data: FormSerializer.call(@form, include_document: true) }
    end

    def create
      form = @workspace.forms.new(form_params)

      if form.save
        render json: { data: FormSerializer.call(form, include_document: true) }, status: :created
      else
        render_validation_errors(form)
      end
    end

    def update
      if @form.update(form_params)
        render json: { data: FormSerializer.call(@form, include_document: true) }
      else
        render_validation_errors(@form)
      end
    end

    def destroy
      @form.destroy
      head :no_content
    end

    def publish
      was_published = @form.status == "published"
      published_at = Time.current
      updated = Form.transaction do
        next false unless @form.update(status: "published", published_at: published_at)

        unless was_published
          Experiments::ConversionTracker.capture_published!(
            workspace: @workspace,
            content_type: "form",
            content_id: @form.id,
            at: published_at
          )
        end
        true
      end
      if updated
        render json: { data: FormSerializer.call(@form) }
      else
        render_validation_errors(@form)
      end
    end

    def unpublish
      if @form.update(status: "draft", published_at: nil)
        render json: { data: FormSerializer.call(@form) }
      else
        render_validation_errors(@form)
      end
    end

    def public_show
      form = Form.find_by!(id: params[:id], status: "published")
      increment_public_view(form.workspace_id, form.id)
      render json: { data: FormSerializer.call(form, include_document: true) }
    end

    def reports
      range = resolve_range
      visitors_by_day = rollups_by_day("content_visitors", range)
      subscribers_by_day = rollups_by_day("content_subscribers", range)

      series = (range[:start_date]..range[:end_date]).map do |day|
        visitors = visitors_by_day.fetch(day, 0)
        subscribers = subscribers_by_day.fetch(day, 0)
        {
          day: day.iso8601,
          visitors: visitors,
          subscribers: subscribers,
          conversion_rate: visitors.positive? ? ((subscribers.to_f / visitors) * 100).round(2) : 0.0
        }
      end

      visitors_total = visitors_by_day.values.sum
      subscribers_total = subscribers_by_day.values.sum
      conversion_rate = visitors_total.positive? ? ((subscribers_total.to_f / visitors_total) * 100).round(2) : 0.0
      submissions_scope = submissions_in_range(range)

      render json: {
        data: {
          range: {
            start: range[:start_date].iso8601,
            end: range[:end_date].iso8601,
            days: (range[:end_date] - range[:start_date]).to_i + 1
          },
          totals: {
            visitors: visitors_total,
            subscribers: subscribers_total,
            conversion_rate: conversion_rate
          },
          series: series,
          referrers: referrer_breakdown(submissions_scope),
          utm: utm_breakdown(submissions_scope)
        }
      }
    end

    private

    def set_form
      @form = @workspace.forms.find(params[:id])
    end

    def filter_by_status(scope)
      status = params[:status].to_s.strip
      return scope if status.empty?
      status = status.downcase

      if Form.respond_to?(:statuses) && !Form.statuses.key?(status)
        render_error(code: "invalid_status", message: "Status is invalid", status: :bad_request)
        return scope.none
      end

      scope.where(status: status)
    end

    def filter_by_query(scope)
      query = params[:q].to_s.strip
      return scope if query.empty?

      sanitized = ActiveRecord::Base.sanitize_sql_like(query)
      scope.where("forms.name ILIKE ?", "%#{sanitized}%")
    end

    def form_params
      permitted = [:name, :status, :display_mode, :published_at, { document: {}, settings: {} }]
      if params.key?(:form)
        params.require(:form).permit(permitted)
      else
        params.permit(permitted)
      end
    end

    def resolve_range
      start_param = params[:start] || params[:from]
      end_param = params[:end] || params[:to]
      if start_param.present? && end_param.present?
        start_date = Date.iso8601(start_param)
        end_date = Date.iso8601(end_param)
        raise ActionController::ParameterMissing, "end must be on or after start" if end_date < start_date
        return { start_date: start_date, end_date: end_date }
      end

      end_date = Date.current
      start_date = end_date - 29
      { start_date: start_date, end_date: end_date }
    rescue ArgumentError
      raise ActionController::ParameterMissing, "range dates are invalid"
    end

    def rollups_by_day(metric, range)
      DailyRollup
        .where(workspace: @workspace, metric: metric, day: range[:start_date]..range[:end_date])
        .where("dimensions @> ?", { "content_type" => "form", "content_id" => @form.id }.to_json)
        .each_with_object(Hash.new(0)) do |row, acc|
          acc[row.day] += row.value.to_i
        end
    end

    def submissions_in_range(range)
      FormSubmission.where(
        workspace: @workspace,
        form_id: @form.id,
        occurred_at: range[:start_date].beginning_of_day..range[:end_date].end_of_day
      )
    end

    def referrer_breakdown(scope)
      scope
        .where.not(referrer: [nil, ""])
        .group(:referrer)
        .order(Arel.sql("COUNT(*) DESC"))
        .limit(5)
        .count
        .map { |label, value| { label: label, value: value } }
    end

    def utm_breakdown(scope)
      {
        source: utm_group(scope, "source"),
        medium: utm_group(scope, "medium"),
        campaign: utm_group(scope, "campaign"),
        term: utm_group(scope, "term"),
        content: utm_group(scope, "content")
      }
    end

    def utm_group(scope, key)
      scope
        .where("utm ? :key", key: key)
        .group(Arel.sql("utm->>'#{key}'"))
        .order(Arel.sql("COUNT(*) DESC"))
        .limit(5)
        .count
        .map { |label, value| { label: label, value: value } }
    end

    def increment_public_view(workspace_id, form_id)
      day = Time.current.to_date
      dimensions = { "content_type" => "form", "content_id" => form_id }

      Rollups::Incrementer.increment!(
        workspace_id: workspace_id,
        day: day,
        metric: "content_visitors",
        dimensions: dimensions
      )

      Rollups::Incrementer.increment!(
        workspace_id: workspace_id,
        day: day,
        metric: "grow_visitors",
        dimensions: dimensions
      )
    end
  end
end
