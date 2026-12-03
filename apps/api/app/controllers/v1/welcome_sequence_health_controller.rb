# frozen_string_literal: true

module V1
  class WelcomeSequenceHealthController < BaseController
    before_action :require_workspace_admin!, only: :create
    rescue_from WelcomeSequenceHealth::Error, with: :render_health_error

    def show
      render json: { data: connection.show(
        receipt_cursor: params[:receipt_cursor], include_operations: params[:include_operations] == "true"
      ) }
    end

    def create
      command = params.require(:command).to_s
      options = params.permit(:form_id, :sequence_id, :receipt_id, :request_id, :repair_receipt_id, :evidence_digest,
        :connection_id, :receipt_cursor, :repair_fixture_id)
        .to_h.symbolize_keys
      options[:review_duration_ms] = params[:review_duration_ms] if params.key?(:review_duration_ms)
      render json: { data: connection.command!(command: command, **options) }
    end

    private

    def connection
      workflow_key = request.path_parameters.fetch(:workflow_key, WelcomeSequenceHealth::Manifest::WELCOME.key)
      WelcomeSequenceHealth::Connection.new(workspace: @workspace, reviewer_id: @current_user.id, workflow_key: workflow_key)
    end

    def render_health_error(error)
      render_error(code: error.code, message: error.message, status: error.status)
    end
  end
end
