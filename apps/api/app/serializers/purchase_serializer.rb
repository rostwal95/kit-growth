# frozen_string_literal: true

class PurchaseSerializer
  class << self
    def call(purchase)
      {
        id: purchase.id,
        workspace_id: purchase.workspace_id,
        product_id: purchase.product_id,
        product_name: purchase.product&.name,
        subscriber_id: purchase.subscriber_id,
        amount_cents: purchase.amount_cents,
        currency: purchase.currency,
        occurred_at: format_time(purchase.occurred_at),
        created_at: format_time(purchase.created_at)
      }
    end

    private

    def format_time(value)
      value&.iso8601
    end
  end
end
