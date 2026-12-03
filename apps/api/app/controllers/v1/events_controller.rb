# frozen_string_literal: true

module V1
  class EventsController < BaseController
    require "base64"

    skip_before_action :authenticate_api_user!, :set_workspace, only: :pixel

    def create
      event_id = params.require(:event_id)
      event_name = params[:event_name] || params.require(:event_type)
      return reject_internal_event if Measurement::EventRegistry.internal?(event_name)

      payload = params[:properties] || params[:payload] || {}
      payload = payload.to_unsafe_h if payload.respond_to?(:to_unsafe_h)
      envelope = Measurement::EventEnvelope.build!(
        event_id: event_id,
        event_name: event_name,
        schema_version: params[:schema_version] || 1,
        workspace_id: @workspace.id,
        actor_type: "user",
        actor_id: @current_user.id,
        subject_type: params[:subject_type],
        subject_id: params[:subject_id],
        source: "api",
        subscriber_id: params[:subscriber_id],
        content_type: params[:content_type],
        content_id: params[:content_id],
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
      events = EventStore.fetch_events(
        day: day,
        workspace_id: @workspace.id,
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
      recipient = Tracking::BroadcastEngagement.find_pixel_recipient(params[:token])
      unless recipient
        return render_error(code: "invalid_tracking_token", message: "Tracking token is invalid", status: :forbidden)
      end

      response.headers["Cache-Control"] = "private, no-store"
      return head :service_unavailable unless Tracking::BroadcastEngagement.enqueue_open(recipient_id: recipient.id)

      send_data(
        Base64.decode64("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="),
        type: "image/gif",
        disposition: "inline"
      )
    rescue ActiveJob::EnqueueError, RedisClient::Error => e
      Rails.error.report(e, context: { operation: "queue_broadcast_open" })
      head :service_unavailable
    end

    private

    def reject_internal_event
      render_error(code: "internal_event", message: "This event is recorded by the server", status: :forbidden)
    end

    def render_error(code:, message:, status:, details: nil)
      error = { code: code, message: message }
      error[:details] = details if details.present?
      render json: { error: error }, status: status
    end
  end
end
