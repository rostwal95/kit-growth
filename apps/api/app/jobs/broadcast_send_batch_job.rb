# frozen_string_literal: true

require "net/smtp"

class BroadcastSendBatchJob < ApplicationJob
  queue_as :default
  RETRY_DELAYS = [5.seconds, 30.seconds].freeze

  def perform(send_batch_id)
    batch = BroadcastSendBatch.find_by(id: send_batch_id)
    return unless batch

    token = SecureRandom.uuid
    return unless claim_batch(batch, token)

    html = batch.approved_html
    queued = batch.broadcast_recipients.where(status: "queued")
    queued.where(next_attempt_at: nil).or(queued.where(next_attempt_at: ..Time.current)).find_each do |recipient|
      attempt_delivery(batch, recipient, html) if claim_recipient(batch, token, recipient)
    end

    finish_batch(batch, token, html)
  end

  private

  def claim_batch(batch, token)
    broadcast = batch.broadcast
    broadcast.with_lock do
      batch.with_lock do
        return false unless BroadcastSendBatch.due(Time.current).exists?(batch.id)
        unless broadcast.scheduled? || broadcast.sending?
          batch.update!(status: "cancelled", completed_at: Time.current, processing_token: nil)
          return false
        end

        broadcast.update!(status: "sending")
        batch.update!(status: "sending", processing_started_at: Time.current, processing_token: token)
        # SMTP cannot confirm the outcome of an interrupted attempt. Retry the
        # remaining queue, while preserving ambiguous attempts for inspection.
        batch.broadcast_recipients.where(status: "sending").update_all(status: "uncertain")
        true
      end
    end
  end

  def claim_recipient(batch, token, recipient)
    BroadcastRecipient.transaction do
      now = Time.current
      renewed = BroadcastSendBatch.where(id: batch.id, processing_token: token)
        .update_all(processing_started_at: now).positive?
      next false unless renewed

      recipient.with_lock do
        next false unless recipient.status == "queued" && (recipient.next_attempt_at.nil? || recipient.next_attempt_at <= now)

        message_id = recipient.provider_message_id.presence || Broadcasts::MessageId.for(recipient, content: batch.approved_content)
        recipient.update!(status: "sending", delivery_started_at: now, next_attempt_at: nil, provider_message_id: message_id,
          delivery_attempts: recipient.delivery_attempts + 1)
      rescue Broadcasts::DeliverySettings::Unavailable
        recipient.update!(status: "failed", delivery_started_at: now, next_attempt_at: nil)
        false
      end
    end
  end

  def attempt_delivery(batch, recipient, html)
    Subscriber.transaction do
      subscriber = Subscriber.lock.find_by(workspace_id: batch.workspace_id, id: recipient.subscriber_id)
      delivery = BroadcastRecipient.where(id: recipient.id, status: "sending")
      next unless delivery.exists?

      unless subscriber&.active? && subscriber.email == recipient.email
        delivery.update_all(status: "skipped")
        next
      end

      begin
        message = BroadcastMailer.broadcast_email(send_batch: batch, recipient: recipient, html: html).deliver_now
      rescue Broadcasts::SmtpDelivery::Failure => error
        record_rejection(delivery, recipient, error, subscriber)
        next
      rescue Errno::ECONNREFUSED, Net::OpenTimeout => error
        schedule_retry(delivery, recipient)
        Rails.logger.warn("Broadcast SMTP connection unavailable error=#{error.class.name} recipient_id=#{recipient.id}")
        next
      rescue Broadcasts::DeliverySettings::Unavailable
        delivery.update_all(status: "failed")
        next
      end
      delivery.update_all(status: "sent", provider_message_id: message.message_id, delivered_at: Time.current)
    end
  rescue StandardError => error
    BroadcastRecipient.where(id: recipient.id, status: "sending").update_all(status: "uncertain")
    Rails.logger.warn("Broadcast delivery outcome unavailable error=#{error.class.name} recipient_id=#{recipient.id}")
  end

  def schedule_retry(delivery, recipient)
    delay = RETRY_DELAYS[recipient.delivery_attempts - 1]
    delivery.update_all(status: delay ? "queued" : "failed", next_attempt_at: delay&.from_now)
  end

  def record_rejection(delivery, recipient, error, subscriber)
    case error.disposition
    when :retry
      schedule_retry(delivery, recipient)
    when :uncertain
      delivery.update_all(status: "uncertain")
    else
      subscriber.update!(status: "bounced") if error.disposition == :bounce
      delivery.update_all(status: "failed")
    end
    Rails.logger.warn("Broadcast SMTP outcome stage=#{error.stage} disposition=#{error.disposition} reply_code=#{error.reply_code} recipient_id=#{recipient.id}")
  end

  def finish_batch(batch, token, html)
    broadcast = batch.broadcast
    broadcast.with_lock do
      batch.with_lock do
        return unless batch.processing_token == token

        counts = batch.broadcast_recipients.group(:status).count
        sent = counts.fetch("sent", 0)
        failed = counts.fetch("failed", 0) + counts.fetch("uncertain", 0)
        skipped = counts.fetch("skipped", 0)
        if counts.fetch("queued", 0).positive?
          batch.update!(status: "queued", sent_count: sent, failed_count: failed, skipped_count: skipped,
            processing_token: nil, last_enqueued_at: nil,
            next_attempt_at: batch.broadcast_recipients.where(status: "queued").minimum(:next_attempt_at))
          return
        end
        status = failed.positive? || sent.zero? ? "failed" : "sent"
        batch.update!(status: status, sent_count: sent, failed_count: failed, skipped_count: skipped,
          processing_token: nil, next_attempt_at: nil, completed_at: Time.current)
        broadcast.update!(status: status, sent_at: sent.positive? ? Time.current : nil, rendered_html: html)
      end
    end
  end
end
