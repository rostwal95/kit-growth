# frozen_string_literal: true

module V1
  class IntegrationsController < BaseController
    def index
      integrations = @workspace.integrations.order(:provider)
      render json: { data: integrations.map { |integration| IntegrationSerializer.call(integration) } }
    end

    def connect
      identifier = params[:id].to_s
      integration = @workspace.integrations.find_by(id: identifier) || @workspace.integrations.find_by(provider: identifier)
      provider = integration&.provider || identifier

      if provider.blank?
        return render_error(code: "missing_parameter", message: "provider is required", status: :bad_request)
      end

      integration ||= @workspace.integrations.new(provider: provider)
      integration.status = "connected"
      integration.credentials = integration_credentials if integration_credentials.present?
      integration.meta = integration_meta if integration_meta.present?
      integration.created_at ||= Time.current

      if integration.save
        render json: { data: IntegrationSerializer.call(integration) }
      else
        render_validation_errors(integration)
      end
    end

    def destroy
      integration = @workspace.integrations.find(params[:id])
      integration.destroy
      head :no_content
    end

    private

    def integration_credentials
      creds = params[:credentials] || params.dig(:integration, :credentials)
      creds.is_a?(ActionController::Parameters) ? creds.permit!.to_h : creds
    end

    def integration_meta
      meta = params[:meta] || params.dig(:integration, :meta)
      meta.is_a?(ActionController::Parameters) ? meta.permit!.to_h : meta
    end
  end
end
