# frozen_string_literal: true

module V1
  class BaseController < ApplicationController
    before_action :authenticate_api_user!
    before_action :set_workspace

    rescue_from ActionController::ParameterMissing, with: :render_parameter_missing
    rescue_from ActiveRecord::RecordNotFound, with: :render_not_found
    rescue_from ActiveRecord::RecordNotUnique, with: :render_conflict

    private

    def set_workspace
      return if performed?

      workspace_id = request.headers["X-Workspace-ID"] || params[:workspace_id]
      if workspace_id.blank?
        return render_error(code: "workspace_required", message: "Workspace ID required", status: :unauthorized)
      end

      @workspace_membership = @current_user.workspace_memberships.includes(:workspace).find_by(workspace_id: workspace_id)
      if @workspace_membership
        @workspace = @workspace_membership.workspace
        return
      end

      render_error(code: "workspace_access_denied", message: "You do not have access to this workspace", status: :forbidden)
    end

    def require_workspace_admin!
      return if %w[owner admin].include?(@workspace_membership&.role)

      render_error(code: "workspace_admin_required", message: "Workspace admin access is required", status: :forbidden)
    end

    def require_platform_operator!
      operator_ids = ENV.fetch("PLATFORM_OPERATOR_USER_IDS", "").split(",").map(&:strip)
      return if operator_ids.include?(@current_user.id.to_s)

      render_error(code: "platform_operator_required", message: "Platform operator access is required", status: :forbidden)
    end

    def render_error(code:, message:, status:)
      render json: { error: { code: code, message: message } }, status: status
    end

    def render_parameter_missing(error)
      render_error(code: "missing_parameter", message: error.message, status: :bad_request)
    end

    def render_not_found(error)
      render_error(code: "not_found", message: error.message, status: :not_found)
    end

    def render_conflict
      render_error(code: "conflicting_record", message: "A record with these values already exists", status: :conflict)
    end

    def render_validation_errors(resource)
      render json: {
        error: {
          code: "validation_error",
          message: "Validation failed",
          details: resource.errors
        }
      }, status: :unprocessable_content
    end

    def pagination_params
      limit = (params[:limit] || params[:per_page] || 50).to_i
      limit = 1 if limit < 1
      limit = 200 if limit > 200
      page = params[:page].to_i
      page = 1 if page < 1
      offset = (page - 1) * limit

      { limit: limit, page: page, offset: offset }
    end
  end
end
