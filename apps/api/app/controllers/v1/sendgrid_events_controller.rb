# frozen_string_literal: true

module V1
  class SendgridEventsController < ApplicationController
    def create
      public_key = ENV["SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY"].presence
      return head :not_found unless public_key
      return head :service_unavailable unless EventStore.certified_for_experiments?
      return head :unsupported_media_type unless request.media_type == "application/json"

      max_body_bytes = Broadcasts::SendgridFeedback::MAX_BODY_BYTES
      return head :content_too_large if request.content_length.to_i > max_body_bytes

      body = request.raw_post
      return head :content_too_large if body.bytesize > max_body_bytes
      return head :unauthorized unless Broadcasts::SendgridFeedback.valid_signature?(
        public_key: public_key,
        signature: request.headers["X-Twilio-Email-Event-Webhook-Signature"],
        timestamp: request.headers["X-Twilio-Email-Event-Webhook-Timestamp"],
        body: body
      )

      wire_events = JSON.parse(body)
      return head :bad_request unless wire_events.is_a?(Array)

      observations = wire_events.filter_map { |event| Broadcasts::SendgridFeedback.normalize(event) }
      return head :accepted if observations.empty?

      head(ApplySendgridFeedbackJob.perform_later(observations) ? :accepted : :service_unavailable)
    rescue JSON::ParserError
      head :bad_request
    rescue ActiveJob::EnqueueError, RedisClient::Error, ConnectionPool::TimeoutError => error
      Rails.error.report(error, context: { operation: "queue_sendgrid_feedback" })
      head :service_unavailable
    end
  end
end
