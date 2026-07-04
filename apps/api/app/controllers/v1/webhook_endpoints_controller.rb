# frozen_string_literal: true

module V1
  class WebhookEndpointsController < BaseController
    def index
      endpoints = @workspace.webhook_endpoints.order(created_at: :desc)
      render json: { data: endpoints.map { |endpoint| WebhookEndpointSerializer.call(endpoint) } }
    end

    def create
      endpoint = @workspace.webhook_endpoints.new(webhook_params)
      endpoint.secret = SecureRandom.hex(16) if endpoint.secret.blank?
      endpoint.created_at ||= Time.current

      if endpoint.save
        render json: { data: WebhookEndpointSerializer.call(endpoint) }, status: :created
      else
        render_validation_errors(endpoint)
      end
    end

    def update
      endpoint = @workspace.webhook_endpoints.find(params[:id])
      if endpoint.update(webhook_params)
        render json: { data: WebhookEndpointSerializer.call(endpoint) }
      else
        render_validation_errors(endpoint)
      end
    end

    def destroy
      endpoint = @workspace.webhook_endpoints.find(params[:id])
      endpoint.destroy
      head :no_content
    end

    private

    def webhook_params
      if params.key?(:webhook_endpoint)
        params.require(:webhook_endpoint).permit(:url, :status, :secret, events: [])
      else
        params.permit(:url, :status, :secret, events: [])
      end
    end
  end
end
