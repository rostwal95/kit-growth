# frozen_string_literal: true

require "digest"
require "uri"

module Tracking
  module BroadcastClick
    PURPOSE = :broadcast_click
    LOCAL_ENDPOINT = "http://localhost:3001/v1/broadcast_click"

    def self.rewrite(html, recipient)
      endpoint = tracking_endpoint
      return html unless endpoint

      document = Nokogiri::HTML5(html)
      rewritten = false
      content_links(document).each_with_index do |anchor, index|
        target = anchor["href"]
        next unless http_url(target)

        token = verifier.generate(
          { "recipient" => recipient.id, "index" => index, "target_digest" => Digest::SHA256.hexdigest(target) },
          purpose: PURPOSE
        )
        url = endpoint.dup
        url.query = URI.encode_www_form(token: token)
        anchor["href"] = url.to_s
        rewritten = true
      end
      rewritten ? document.to_html : html
    end

    def self.resolve(token)
      return unless token.is_a?(String) && token.present? && token.bytesize <= 2.kilobytes

      claim = verifier.verified(token, purpose: PURPOSE)
      return unless claim.is_a?(Hash)

      index = claim["index"]
      return unless index.is_a?(Integer) && index >= 0

      recipient = BroadcastRecipient.includes(:subscriber, send_batch: :broadcast).find_by(
        id: claim["recipient"], status: %w[sending sent uncertain]
      )
      batch = recipient&.send_batch
      return unless batch && recipient.subscriber&.workspace_id == batch.workspace_id &&
        batch.broadcast&.workspace_id == batch.workspace_id

      target = content_links(Nokogiri::HTML5(batch.approved_html))[index]&.[]("href")
      return unless http_url(target) && Digest::SHA256.hexdigest(target) == claim["target_digest"]

      [target, recipient]
    end

    def self.enqueue(recipient)
      return unless EventStore.certified_for_experiments? && recipient.subscriber.email == recipient.email

      job = RecordBroadcastClickJob.perform_later(recipient_id: recipient.id, occurred_at: Time.current)
      Rails.logger.warn("Broadcast click could not queue") unless job
    rescue ActiveJob::EnqueueError, RedisClient::Error, ConnectionPool::TimeoutError => error
      Rails.error.report(error, context: { operation: "queue_broadcast_click" })
    end

    def self.tracking_endpoint
      local = Rails.env.development? || Rails.env.test?
      uri = http_url(ENV["TRACKING_CLICK_ENDPOINT"].presence || (LOCAL_ENDPOINT if local))
      return unless uri && !uri.query && !uri.fragment && (local || uri.is_a?(URI::HTTPS))

      uri
    end

    def self.content_links(document)
      document.css("a[href]").reject { |anchor| anchor.ancestors("footer").any? }
    end

    def self.http_url(value)
      return unless value.is_a?(String) && !value.match?(/[[:space:][:cntrl:]\\]/)

      uri = URI.parse(value)
      uri if uri.is_a?(URI::HTTP) && uri.host.present? && uri.userinfo.nil?
    rescue URI::InvalidURIError
      nil
    end

    def self.verifier
      Rails.application.message_verifier(PURPOSE)
    end

    private_class_method :tracking_endpoint, :content_links, :http_url, :verifier
  end
end
