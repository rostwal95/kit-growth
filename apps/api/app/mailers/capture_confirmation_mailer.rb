# frozen_string_literal: true

require "uri"

class CaptureConfirmationMailer < ApplicationMailer
  def confirmation(subscriber, request_version)
    subscriber.with_lock do
      return unless subscriber.pending_confirmation? && !subscriber.complained_at? &&
        Captures::Consent.request_version(subscriber) == request_version

      capture = Captures::Consent.capture_for(Captures::Consent.confirmation_submission(subscriber))
      build_confirmation(subscriber, capture, Captures::Consent.issue(subscriber))
    end
  end

  def capture_verification(submission, request_version)
    subscriber = submission.subscriber
    return unless subscriber

    subscriber.with_lock do
      submission.reload
      return unless subscriber.active? && !subscriber.complained_at? && submission.subscriber_id == subscriber.id &&
        submission.workspace_id == subscriber.workspace_id && !submission.confirmed_at? &&
        Captures::Consent.request_version(submission) == request_version

      capture = Captures::Consent.capture_for(submission)
      return unless capture

      build_confirmation(subscriber, capture, Captures::Consent.issue_for_capture(submission, subscriber))
    end
  end

  private

  def build_confirmation(subscriber, capture, token)
    uri = confirmation_origin
    uri.path = "/v1/public/subscribers/confirm"
    uri.query = URI.encode_www_form(token: token)
    copy = Captures::IncentiveEmail.configuration(capture) || {}
    subject = mail_text(copy["subject"]) || "Confirm your subscription"
    button = copy["button"]
    label = (mail_text(button["text"]) if button.is_a?(Hash)) || "Confirm your subscription"
    body = Captures::IncentiveEmail.sanitize_body(copy["body"])

    if body.present?
      helpers = ActionController::Base.helpers
      html = helpers.safe_join([body.html_safe, helpers.content_tag(:p, helpers.link_to(label, uri.to_s))])
      plain_text = Nokogiri::HTML5.fragment(body).text.strip
      mail(to: subscriber.email, subject: subject) do |format|
        format.text { render plain: "#{plain_text}\n\n#{label}: #{uri}\n" }
        format.html { render html: html }
      end
    else
      mail(to: subscriber.email, subject: subject, body: "#{label}: #{uri}", content_type: "text/plain")
    end
  end

  def mail_text(value)
    value.gsub(/[[:cntrl:]]+/, " ").strip.truncate(150, omission: "").presence if value.is_a?(String)
  end

  def confirmation_origin
    origin = ENV["PUBLIC_API_ORIGIN"].presence
    origin ||= "http://localhost:3001" unless Rails.env.production?
    uri = URI.parse(origin.to_s)
    allowed_scheme = Rails.env.production? ? uri.is_a?(URI::HTTPS) : uri.is_a?(URI::HTTP)
    unless allowed_scheme && uri.host.present? && !uri.userinfo && uri.path.to_s.in?(["", "/"]) && !uri.query && !uri.fragment
      raise ArgumentError, "Set PUBLIC_API_ORIGIN to the trusted API origin for capture confirmations"
    end
    uri
  end
end
