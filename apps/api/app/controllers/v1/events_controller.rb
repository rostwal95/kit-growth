# frozen_string_literal: true

module V1
  class EventsController < BaseController
    require "base64"

    skip_before_action :authenticate_api_user!, :set_workspace, only: :pixel

    def create
      event_id = params.require(:event_id)
      event_name = params[:event_name] || params.require(:event_type)
      payload = params[:properties] || params[:payload] || {}
      payload = payload.to_unsafe_h if payload.respond_to?(:to_unsafe_h)
      workspace_id = resolve_workspace_id
      return render_error(code: "workspace_required", message: "workspace_id is required", status: :unauthorized) if workspace_id.blank?

      envelope = Measurement::EventEnvelope.build!(
        event_id: event_id,
        event_name: event_name,
        schema_version: params[:schema_version] || 1,
        workspace_id: workspace_id,
        actor_type: params[:actor_type],
        actor_id: params[:actor_id],
        subject_type: params[:subject_type],
        subject_id: params[:subject_id],
        source: params[:source] || "api",
        subscriber_id: params[:subscriber_id],
        content_type: params[:content_type],
        content_id: params[:content_id],
        experiment_id: params[:experiment_id],
        variant_id: params[:variant_id],
        occurred_at: params.require(:occurred_at),
        properties: payload
      )

      job = IngestEventJob.perform_later(**envelope.to_h)

      render json: { status: "queued", event_id: envelope.event_id, job_id: job.job_id }, status: :accepted
    rescue ActionController::ParameterMissing => e
      render_error(code: "missing_parameter", message: e.message, status: :bad_request)
    rescue Measurement::InvalidEvent => e
      render_error(code: e.code, message: e.message, status: :unprocessable_content, details: e.details)
    end

    def index
      day = Date.iso8601(params.require(:day))
      limit = (params[:limit] || 50).to_i
      limit = [[limit, 1].max, 500].min
      workspace_id = resolve_workspace_id
      return render_error(code: "workspace_required", message: "workspace_id is required", status: :unauthorized) if workspace_id.blank?

      events = EventStore.fetch_events(
        day: day,
        workspace_id: workspace_id,
        limit: limit,
        subscriber_id: params[:subscriber_id],
        content_type: params[:content_type],
        content_id: params[:content_id],
        event_type: params[:event_type]
      )

      render json: { data: events, meta: { day: day.iso8601 } }
    rescue ActionController::ParameterMissing => e
      render_error(code: "missing_parameter", message: e.message, status: :bad_request)
    rescue ArgumentError => e
      render_error(code: "invalid_parameter", message: e.message, status: :bad_request)
    end

    def pixel
      workspace_id = resolve_workspace_id
      return render_error(code: "workspace_required", message: "workspace_id is required", status: :unauthorized) if workspace_id.blank?

      event_type = params[:event_type] || "email_open"
      payload = params[:properties] || {}
      payload = payload.to_unsafe_h if payload.respond_to?(:to_unsafe_h)

      occurred_at = parse_time(params[:occurred_at]) || Time.current
      event_id = params[:event_id].presence || Measurement::EventId.deterministic(
        workspace_id,
        event_type,
        params[:subscriber_id],
        params[:content_type],
        params[:content_id],
        occurred_at.iso8601(6)
      )

      IngestEventJob.perform_later(
        event_id: event_id,
        workspace_id: workspace_id,
        event_type: event_type,
        payload: payload,
        occurred_at: occurred_at,
        source: "pixel",
        subscriber_id: params[:subscriber_id],
        content_type: params[:content_type],
        content_id: params[:content_id]
      )

      send_data(
        Base64.decode64("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="),
        type: "image/gif",
        disposition: "inline"
      )
    end

    private

    def resolve_workspace_id
      return @workspace.id if @workspace

      workspace_id = request.headers["X-Workspace-ID"] || params[:workspace_id]
      workspace_id.presence
    end

    def parse_time(value)
      return nil if value.blank?

      Time.iso8601(value)
    rescue ArgumentError
      nil
    end

    def render_error(code:, message:, status:, details: nil)
      error = { code: code, message: message }
      error[:details] = details if details.present?
      render json: { error: error }, status: status
    end
  end
end
