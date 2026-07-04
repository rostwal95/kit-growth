# frozen_string_literal: true

module V1
  class SubscriberPurchasesController < BaseController
    before_action :set_subscriber

    def index
      purchases = @subscriber.purchases.includes(:product).order(occurred_at: :desc)
      render json: { data: purchases.map { |purchase| PurchaseSerializer.call(purchase) } }
    end

    private

    def set_subscriber
      @subscriber = @workspace.subscribers.find(params[:subscriber_id])
    end
  end
end
