# frozen_string_literal: true

require "uri"

module Captures
  class Submission
    Result = Struct.new(:status, :message, :errors, :retry_after, keyword_init: true) do
      def success?
        errors.blank?
      end
    end

    def self.call(capture:, params:, request:)
      new(capture: capture, params: params, request: request).call
    end

    def initialize(capture:, params:, request:)
      @capture = capture
      @params = params
      @request = request
      @content_type = capture.is_a?(Form) ? "form" : "landing_page"
    end

    def call
      return Result.new(status: :accepted) if @params[:website].present?

      retry_after = Limits.submission_retry_after(capture: @capture, ip: @request.remote_ip)
      if retry_after
        return failure(:too_many_requests, "Too many submissions. Please try again later.",
          { base: ["rate limit reached"] }, retry_after: retry_after)
      end

      email = @params[:email].to_s.strip.downcase
      unless email.length <= 254 && email.match?(URI::MailTo::EMAIL_REGEXP)
        return failure(:bad_request, "Email is invalid", { email: ["is invalid"] })
      end

      subscriber = nil
      submission = nil
      result = @capture.with_lock("FOR SHARE") do
        raise ActiveRecord::RecordNotFound, "Published capture not found" unless @capture.published?

        subscriber = find_or_create_subscriber(email)
        subscriber.with_lock do
          next if subscriber.bounced? || subscriber.complained_at?

          if subscriber.unsubscribed?
            subscriber.update!(status: "pending_confirmation", confirmation_requested_at: nil,
              confirmation_submission_id: nil, confirmed_at: nil)
          end
          submissions = @capture.form_submissions.where(workspace_id: @capture.workspace_id, subscriber_id: subscriber.id)
          submission = submissions.order(:occurred_at, :id).first || create_submission(submissions)
        end
        Result.new(status: :accepted)
      end
      if submission && subscriber.pending_confirmation?
        Consent.request_confirmation(subscriber, submission_id: submission.id)
      elsif submission && (submission.selected_tag_ids.any? || IncentiveEmail.enabled?(@capture))
        Consent.request_capture_confirmation(submission)
      end
      result
    rescue ActiveRecord::RecordInvalid => e
      failure(:unprocessable_content, "Validation failed", e.record.errors)
    rescue RedisClient::Error, ConnectionPool::TimeoutError => error
      Rails.error.report(error, context: { operation: "capture_submission_limit" })
      failure(:service_unavailable, "Signups are temporarily unavailable. Please try again later.", { base: ["retry later"] })
    end

    private

    def find_or_create_subscriber(email)
      subscribers = @capture.workspace.subscribers
      existing = subscribers.find_by(email: email)
      return existing if existing

      subscribers.create_or_find_by!(email: email) { |subscriber| configure_subscriber(subscriber) }
    end

    def configure_subscriber(subscriber)
      settings = @capture.settings || {}
      subscriber.status = "pending_confirmation" if Consent.confirmation_required?(settings)
      fields = %w[editor content form fields].reduce(settings) do |section, key|
        section[key] if section.is_a?(Hash)
      end
      fields = Array(fields).select { |field| field.is_a?(Hash) }
      field_types = fields.map { |field| field["type"] }
      field_types = %w[first_name email] if fields.empty?
      subscriber.first_name = bounded_text(@params[:first_name]) if field_types.include?("first_name")
      subscriber.last_name = bounded_text(@params[:last_name]) if field_types.include?("last_name")
      subscriber.signup_source = @content_type

      keys = fields.filter_map { |field| field["key"] if field["type"] == "custom" }
      subscriber.custom_fields = @params[:custom_fields].to_h.slice(*keys).transform_values { |value| bounded_text(value) }.compact
      subscriber.utm = utm
    end

    def create_submission(submissions)
      selected = Array(@params[:tag_ids]) & TagSelection.published_ids(@capture)
      submission = submissions.create!(
        occurred_at: Time.current,
        ip: @request.remote_ip,
        user_agent: @request.user_agent,
        selected_tag_ids: @capture.workspace.tags.active.where(id: selected).pluck(:id),
        utm: utm,
        referrer: bounded_text(@params[:referrer].presence || @request.referer, limit: 2048)
      )
      dimensions = { "content_type" => @content_type, "content_id" => @capture.id }
      %w[content_subscribers grow_subscribers].each do |metric|
        Rollups::Incrementer.increment!(workspace_id: @capture.workspace_id, day: submission.occurred_at.to_date,
          metric: metric, dimensions: dimensions)
      end
      submission
    end

    def utm
      @params[:utm].to_h.slice(*%w[source medium campaign term content])
        .transform_values { |value| bounded_text(value) }.compact.presence
    end

    def bounded_text(value, limit: 255)
      value.strip.truncate(limit, omission: "").presence if value.is_a?(String)
    end

    def failure(status, message, errors, retry_after: nil)
      Result.new(status: status, message: message, errors: errors, retry_after: retry_after)
    end
  end
end
