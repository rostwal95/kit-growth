# frozen_string_literal: true

class BroadcastMailer < ApplicationMailer
  def broadcast_email(broadcast:, recipient:, html:)
    @broadcast = broadcast
    @recipient = recipient

    headers["X-Kit-Broadcast-ID"] = broadcast.id
    headers["X-Kit-Recipient-ID"] = recipient.id
    headers["X-Kit-Subscriber-ID"] = recipient.subscriber_id
    headers["X-Kit-Send-Batch-ID"] = recipient.send_batch_id
    headers["X-Kit-Workspace-ID"] = broadcast.workspace_id
    headers["Message-ID"] = "<broadcast-#{recipient.id}@kit.local>"

    mail(
      to: recipient.email,
      from: formatted_from(broadcast),
      subject: broadcast.subject.to_s,
      reply_to: broadcast.from_email.presence
    ) do |format|
      format.html { render html: html.to_s.html_safe, layout: false }
    end
  end

  private

  def formatted_from(broadcast)
    from_email = broadcast.from_email.presence || ENV.fetch("MAILER_FROM", "no-reply@kit.local")
    from_name = broadcast.from_name.to_s.strip
    return from_email if from_name.blank?

    "#{from_name} <#{from_email}>"
  end
end
