# frozen_string_literal: true

class BroadcastMailer < ApplicationMailer
  def broadcast_email(send_batch:, recipient:, html:)
    content = send_batch.approved_content
    endpoint = Broadcasts::DeliverySettings.unsubscribe_endpoint
    unsubscribe_url = Tracking::BroadcastUnsubscribe.link_for(recipient, endpoint: endpoint)
    if Broadcasts::DeliverySettings.one_click_available?(endpoint)
      headers["List-Unsubscribe"] = "<#{unsubscribe_url}>"
      headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    end
    message_id = recipient.provider_message_id.presence || Broadcasts::MessageId.for(recipient, content: content)
    headers["Message-ID"] = "<#{message_id}>"

    html = Tracking::BroadcastClick.rewrite(personalized_footer(html, content, unsubscribe_url), recipient)
    message = mail(
      to: recipient.email,
      from: formatted_from(content),
      subject: content["subject"],
      reply_to: content["from_email"].presence
    ) do |format|
      format.html { render html: with_tracking_pixel(html, recipient).html_safe, layout: false }
    end
    if message.delivery_method.instance_of?(Mail::SMTP)
      message.delivery_method(Broadcasts::SmtpDelivery, message.delivery_method.settings)
    end
    raise Broadcasts::DeliverySettings::Unavailable, "Broadcast delivery is disabled." unless message.perform_deliveries

    message.raise_delivery_errors = true
    message
  end

  private

  def formatted_from(content)
    from_email = Broadcasts::MessageId.sender_email(content)
    from_name = content["from_name"].to_s.strip
    return from_email if from_name.blank?

    address = Mail::Address.new(from_email)
    address.display_name = from_name
    address.format
  end

  def with_tracking_pixel(html, recipient)
    url = Tracking::BroadcastEngagement.pixel_url(recipient)
    return html if url.blank?

    pixel = %(<img src="#{ERB::Util.html_escape(url)}" width="1" height="1" alt="">)
    html.sub("</body>", "#{pixel}</body>")
  end

  def personalized_footer(html, content, url)
    approved_address = content["postal_address"]
    address = approved_address.presence || Broadcasts::DeliverySettings.postal_address
    preview = Broadcasts::RenderService.footer(approved_address)
    footer = Broadcasts::RenderService.footer(address, unsubscribe_url: url)
    if preview.present? && html.include?(preview)
      html.sub(preview) { footer }
    else
      html.sub("</body>") { "#{footer}</body>" }
    end
  end
end
