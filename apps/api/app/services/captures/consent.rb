# frozen_string_literal: true

require "digest"
require "openssl"

module Captures
  module Consent
    PURPOSE = :capture_opt_in
    CAPTURE_PURPOSE = :capture_submission_opt_in
    REQUEST_INTERVAL = 5.minutes
    Result = Data.define(:status, :capture)

    def self.confirmation_required?(settings)
      incentive = settings.is_a?(Hash) ? settings["incentive"] : nil
      return true unless incentive.is_a?(Hash)

      incentive["enabled"] != false && incentive["autoConfirm"] != true
    end

    def self.issue(subscriber)
      verifier.generate({ "id" => subscriber.id, "address_hmac" => address_hmac(subscriber),
        "requested_at" => request_version(subscriber) },
        purpose: PURPOSE, expires_in: 48.hours)
    end

    def self.issue_for_capture(submission, subscriber)
      verifier.generate({ "id" => submission.id, "address_hmac" => address_hmac(subscriber),
        "requested_at" => request_version(submission) }, purpose: CAPTURE_PURPOSE, expires_in: 48.hours)
    end

    def self.request_confirmation(subscriber, submission_id: nil)
      subscriber.with_lock do
        next unless subscriber.pending_confirmation? && !subscriber.complained_at?

        requested_at = subscriber.confirmation_requested_at
        next if requested_at && requested_at > REQUEST_INTERVAL.ago
        next unless Limits.allow_confirmation?(subscriber.email)

        subscriber.update!(confirmation_requested_at: Time.current, confirmation_submission_id: submission_id)
        delivery = CaptureConfirmationMailer.confirmation(subscriber, request_version(subscriber)).deliver_later
        raise ActiveRecord::Rollback unless delivery
      end
    rescue ActiveJob::EnqueueError, RedisClient::Error, ConnectionPool::TimeoutError => error
      Rails.error.report(error, context: { operation: "capture_confirmation_enqueue" })
    end

    def self.request_capture_confirmation(submission)
      subscriber = submission.subscriber
      return unless subscriber

      subscriber.with_lock do
        submission.reload
        next unless subscriber.active? && !subscriber.complained_at? && submission.subscriber_id == subscriber.id &&
          submission.workspace_id == subscriber.workspace_id && !submission.confirmed_at?
        next if submission.confirmation_requested_at && submission.confirmation_requested_at > REQUEST_INTERVAL.ago
        next unless Limits.allow_confirmation?(subscriber.email)

        submission.update!(confirmation_requested_at: Time.current)
        delivery = CaptureConfirmationMailer.capture_verification(submission, request_version(submission)).deliver_later
        raise ActiveRecord::Rollback unless delivery
      end
    rescue ActiveJob::EnqueueError, RedisClient::Error, ConnectionPool::TimeoutError, ActiveRecord::RecordNotFound => error
      Rails.error.report(error, context: { operation: "capture_confirmation_enqueue" })
    end

    def self.confirm(token)
      return Result.new(:invalid, nil) unless token.is_a?(String) && token.bytesize <= 2.kilobytes

      capture_claims = verifier.verified(token, purpose: CAPTURE_PURPOSE)
      return confirm_capture(capture_claims) if capture_claims.is_a?(Hash)

      claims = verifier.verified(token, purpose: PURPOSE)
      return Result.new(:invalid, nil) unless claims.is_a?(Hash)

      subscriber = Subscriber.find_by(id: claims["id"])
      return Result.new(:invalid, nil) unless subscriber

      subscriber.with_lock do
        next Result.new(:invalid, nil) unless !subscriber.complained_at? && valid_claims?(claims, subscriber, subscriber)
        next Result.new(:already_confirmed, nil) if subscriber.active? && subscriber.confirmed_at.present?
        next Result.new(:invalid, nil) unless subscriber.pending_confirmation?

        now = Time.current
        subscriber.update!(status: "active", confirmed_at: now)
        submission = confirmation_submission(subscriber)
        capture = capture_for(submission)
        finish_capture!(submission, subscriber, capture, now) if capture && !submission.confirmed_at?
        Result.new(:confirmed, capture)
      end
    rescue ActiveRecord::RecordNotFound
      Result.new(:invalid, nil)
    end

    def self.confirmation_submission(subscriber)
      subscriber.form_submissions.find_by(id: subscriber.confirmation_submission_id, workspace_id: subscriber.workspace_id)
    end

    def self.capture_for(submission)
      return unless submission

      if submission.form_id
        Form.published.find_by(id: submission.form_id, workspace_id: submission.workspace_id)
      elsif submission.landing_page_id
        LandingPage.published.find_by(id: submission.landing_page_id, workspace_id: submission.workspace_id)
      end
    end

    def self.confirm_capture(claims)
      submission = FormSubmission.find_by(id: claims["id"])
      subscriber = submission&.subscriber
      return Result.new(:invalid, nil) unless subscriber

      subscriber.with_lock do
        submission.reload
        next Result.new(:invalid, nil) unless subscriber.active? && !subscriber.complained_at? &&
          submission.workspace_id == subscriber.workspace_id &&
          submission.subscriber_id == subscriber.id && valid_claims?(claims, subscriber, submission)
        next Result.new(:already_confirmed, nil) if submission.confirmed_at?

        capture = capture_for(submission)
        next Result.new(:invalid, nil) unless capture

        finish_capture!(submission, subscriber, capture, Time.current)
        Result.new(:confirmed, capture)
      end
    end

    def self.finish_capture!(submission, subscriber, capture, confirmed_at)
      TagSelection.apply!(submission, subscriber, capture)
      submission.update!(confirmed_at: confirmed_at)
    end

    def self.valid_claims?(claims, subscriber, subject)
      matching_address?(claims, subscriber) && claims["requested_at"].present? &&
        claims["requested_at"] == request_version(subject)
    end

    def self.verifier
      Rails.application.message_verifier(:capture_confirmation)
    end

    def self.address_hmac(subscriber)
      key = Rails.application.key_generator.generate_key("capture-confirmation-address")
      OpenSSL::HMAC.hexdigest("SHA256", key, subscriber.email)
    end

    def self.matching_address?(claims, subscriber)
      if claims.key?("address_hmac")
        provided = claims["address_hmac"]
        expected = address_hmac(subscriber)
      else
        provided = claims["address"]
        expected = Digest::SHA256.hexdigest(subscriber.email)
      end

      provided.is_a?(String) && ActiveSupport::SecurityUtils.secure_compare(expected, provided)
    end

    def self.request_version(subject)
      subject.confirmation_requested_at&.utc&.iso8601(6)
    end

    private_class_method :verifier, :address_hmac, :matching_address?, :confirm_capture, :valid_claims?, :finish_capture!
  end
end
