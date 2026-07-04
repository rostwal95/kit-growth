# frozen_string_literal: true

require "uri"

module LandingPages
  class SubmissionService
    Result = Struct.new(:submission, :subscriber, :errors, :status, :message, keyword_init: true) do
      def success?
        errors.blank?
      end
    end

    def self.call(landing_page:, params:, request:)
      new(landing_page: landing_page, params: params, request: request).call
    end

    def initialize(landing_page:, params:, request:)
      @landing_page = landing_page
      @params = params
      @request = request
    end

    def call
      return failure(status: :conflict, message: "Landing page is not published") unless landing_page_published?

      email = normalized_email
      unless valid_email?(email)
        return failure(status: :bad_request, message: "Email is invalid", errors: { email: ["is invalid"] })
      end

      occurred_at = parse_occurred_at(@params[:occurred_at])
      return occurred_at if occurred_at.is_a?(Result)

      submission = nil
      subscriber = nil

      ActiveRecord::Base.transaction do
        subscriber = find_or_build_subscriber(email)
        subscriber.save!
        apply_tags(subscriber)

        submission = FormSubmission.new(
          workspace: @landing_page.workspace,
          landing_page: @landing_page,
          subscriber: subscriber,
          occurred_at: occurred_at,
          ip: @request.remote_ip,
          user_agent: @request.user_agent,
          utm: normalized_hash(@params[:utm]),
          referrer: normalized_referrer
        )
        submission.save!
      end

      increment_rollups(day: occurred_at.to_date)

      Result.new(submission: submission, subscriber: subscriber, status: :created, message: "created")
    rescue ActiveRecord::RecordInvalid => e
      failure(status: :unprocessable_entity, message: "Validation failed", errors: e.record.errors)
    end

    private

    def landing_page_published?
      return @landing_page.published? if @landing_page.respond_to?(:published?)
      @landing_page.status == "published"
    end

    def normalized_email
      @params[:email].to_s.strip.downcase
    end

    def valid_email?(email)
      email.present? && email.match?(URI::MailTo::EMAIL_REGEXP)
    end

    def parse_occurred_at(value)
      return Time.current if value.blank?
      Time.iso8601(value.to_s)
    rescue ArgumentError
      failure(
        status: :bad_request,
        message: "occurred_at is invalid",
        errors: { occurred_at: ["is invalid"] }
      )
    end

    def find_or_build_subscriber(email)
      subscriber = @landing_page.workspace.subscribers.find_or_initialize_by(email: email)
      subscriber.first_name = @params[:first_name] if @params[:first_name].present?
      subscriber.last_name = @params[:last_name] if @params[:last_name].present?
      subscriber.status ||= "active"
      subscriber.signup_source ||= "landing_page"

      custom_fields = normalized_hash(@params[:custom_fields])
      if custom_fields.is_a?(Hash)
        existing = subscriber.custom_fields || {}
        subscriber.custom_fields = existing.merge(custom_fields)
      end

      utm = normalized_hash(@params[:utm])
      subscriber.utm = utm if utm.is_a?(Hash)
      subscriber
    end

    def apply_tags(subscriber)
      tag_ids = Array(@params[:tag_ids]).map(&:to_s).reject(&:blank?).uniq
      return if tag_ids.empty?

      tags = @landing_page.workspace.tags.where(id: tag_ids)
      return if tags.empty?

      existing_ids = subscriber.tag_ids
      new_tags = tags.reject { |tag| existing_ids.include?(tag.id) }
      return if new_tags.empty?

      subscriber.tags << new_tags
    end

    def increment_rollups(day:)
      dimensions = {
        "content_type" => "landing_page",
        "content_id" => @landing_page.id
      }

      Rollups::Incrementer.increment!(
        workspace_id: @landing_page.workspace_id,
        day: day,
        metric: "content_subscribers",
        dimensions: dimensions
      )

      Rollups::Incrementer.increment!(
        workspace_id: @landing_page.workspace_id,
        day: day,
        metric: "grow_subscribers",
        dimensions: dimensions
      )
    end

    def failure(status:, message:, errors: {})
      Result.new(errors: errors, status: status, message: message)
    end

    def normalized_hash(value)
      return value.to_h if value.respond_to?(:to_h)
      value
    end

    def normalized_referrer
      referrer = @params[:referrer].presence || @request.referer
      referrer.to_s.strip.presence
    end
  end
end
