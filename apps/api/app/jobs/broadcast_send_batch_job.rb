# frozen_string_literal: true

class BroadcastSendBatchJob < ApplicationJob
  queue_as :default

  PROCESSING_LEASE = 5.minutes

  def perform(send_batch_id)
    send_batch = BroadcastSendBatch.includes(:broadcast, broadcast_recipients: :subscriber).find(send_batch_id)
    return unless claim_batch(send_batch)

    broadcast = send_batch.broadcast

    render_html = Broadcasts::RenderService.call(broadcast)
    now = Time.current

    send_batch.broadcast_recipients.find_each do |recipient|
      next unless claim_recipient(recipient)

      begin
        message = BroadcastMailer.broadcast_email(
          broadcast: broadcast,
          recipient: recipient,
          html: render_html
        ).deliver_now

        recipient.update!(
          status: "sent",
          provider_message_id: message&.message_id,
          delivered_at: Time.current
        )
      rescue StandardError => e
        recipient.update!(status: "failed")
        Rails.logger.warn("Broadcast send failed error=#{e.message} recipient_id=#{recipient.id}")
      end
    end

    sent_count = send_batch.broadcast_recipients.where(status: "sent").count
    failed_count = send_batch.broadcast_recipients.where.not(status: "sent").count
    send_batch.update!(
      status: failed_count.positive? ? "failed" : "sent",
      sent_count: sent_count,
      failed_count: failed_count,
      completed_at: Time.current
    )

    broadcast.update!(
      status: failed_count.positive? ? "failed" : "sent",
      sent_at: sent_count.positive? ? now : nil,
      rendered_html: render_html
    )
  end

  private

  def claim_batch(send_batch)
    send_batch.with_lock do
      return false if send_batch.status == "sent"
      if send_batch.status == "sending" && send_batch.processing_started_at&.after?(PROCESSING_LEASE.ago)
        return false
      end

      send_batch.update!(status: "sending", processing_started_at: Time.current, completed_at: nil)
      true
    end
  end

  def claim_recipient(recipient)
    recipient.with_lock do
      return false if recipient.status == "sent"
      if recipient.status == "sending" && recipient.delivery_started_at&.after?(PROCESSING_LEASE.ago)
        return false
      end

      recipient.update!(status: "sending", delivery_started_at: Time.current)
      true
    end
  end
end
