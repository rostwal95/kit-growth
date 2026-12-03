# frozen_string_literal: true

module V1
  class MailWebhooksController < BaseController
    before_action :require_local_fixtures!
    before_action :require_workspace_admin!

    def mailpit
      handle_fixture("mailpit")
    end

    def mailhog
      handle_fixture("mailhog")
    end

    private

    def require_local_fixtures!
      head :not_found unless Rails.env.development? || Rails.env.test?
    end

    def handle_fixture(provider)
      event_name = case params[:event].to_s.downcase
      when "open", "opened" then "email_open"
      when "click", "clicked" then "email_click"
      end

      if event_name && (recipient = find_recipient)
        Tracking::BroadcastEngagement.record!(recipient_id: recipient.id, event_name: event_name, source: "#{provider}_fixture")
      end

      head :accepted
    end

    def find_recipient
      recipients = BroadcastRecipient.joins(:send_batch).where(
        status: "sent", broadcast_send_batches: { workspace_id: @workspace.id }
      )
      if params[:recipient_id].is_a?(String)
        recipients.find_by(id: params[:recipient_id])
      elsif params[:broadcast_id].is_a?(String) && params[:subscriber_id].is_a?(String)
        recipients.where(broadcast_send_batches: { broadcast_id: params[:broadcast_id] })
          .order(delivered_at: :desc).find_by(subscriber_id: params[:subscriber_id])
      end
    end
  end
end
