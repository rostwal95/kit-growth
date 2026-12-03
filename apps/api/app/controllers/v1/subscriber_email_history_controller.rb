# frozen_string_literal: true

module V1
  class SubscriberEmailHistoryController < BaseController
    before_action :set_subscriber

    def index
      pagination = pagination_params
      recipients = BroadcastRecipient
        .joins(send_batch: :broadcast)
        .where(subscriber_id: @subscriber.id, broadcast_send_batches: { workspace_id: @workspace.id })
        .select(
          "broadcast_recipients.*, broadcasts.sent_at, broadcast_send_batches.broadcast_id",
          "COALESCE(broadcast_send_batches.approved_content->>'subject', broadcasts.subject) AS subject"
        )
        .order(Arel.sql("COALESCE(broadcast_recipients.delivered_at, broadcast_recipients.created_at) DESC"))
        .limit(pagination[:limit])
        .offset(pagination[:offset])

      render json: {
        data: recipients.map { |recipient| serialize_recipient(recipient) },
        meta: {
          page: pagination[:page],
          per_page: pagination[:limit]
        }
      }
    end

    private

    def set_subscriber
      @subscriber = @workspace.subscribers.find(params[:subscriber_id])
    end

    def serialize_recipient(recipient)
      {
        id: recipient.id,
        broadcast_id: recipient.broadcast_id,
        subject: recipient.subject,
        status: recipient.status,
        sent_at: recipient.status == "sent" ? (recipient.delivered_at || recipient.sent_at)&.iso8601 : nil
      }
    end
  end
end
