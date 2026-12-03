# frozen_string_literal: true

module V1
  class IntegrationsController < BaseController
    before_action :require_workspace_admin!, only: %i[connect destroy]

    def index
      integrations = @workspace.integrations.order(:provider)
      render json: { data: integrations.map { |integration| IntegrationSerializer.call(integration) } }
    end

    def connect
      nested = params[:integration]
      unsupported_payload = params.key?(:integration) && !(nested.is_a?(ActionController::Parameters) && nested.empty?)
      if unsupported_payload || params.key?(:credentials) || params.key?(:meta)
        return render_error(code: "fixture_parameters_unsupported", message: "Simulated connections accept no credentials or settings", status: :bad_request)
      end

      identifier = params[:id].to_s
      if identifier.blank?
        return render_error(code: "missing_parameter", message: "provider is required", status: :bad_request)
      end

      integrations = @workspace.integrations
      integration = integrations.find_by(id: identifier) ||
        integrations.find_by(provider: identifier) ||
        integrations.create_or_find_by!(provider: identifier)
      integration.update!(status: "connected") unless integration.status == "connected"
      render json: { data: IntegrationSerializer.call(integration) }
    end

    def destroy
      integration = @workspace.integrations.find(params[:id])
      integration.destroy
      head :no_content
    end
  end
end
