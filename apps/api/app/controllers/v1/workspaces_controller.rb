# frozen_string_literal: true

module V1
  class WorkspacesController < ApplicationController
    before_action :authenticate_api_user!
    before_action :set_user

    def index
      memberships = @user.workspace_memberships.includes(:workspace).order("workspaces.created_at DESC")
      render json: {
        data: memberships.map { |membership| WorkspaceSerializer.call(membership.workspace, role: membership.role) }
      }
    end

    def show
      membership = @user.workspace_memberships.includes(:workspace).find_by!(workspace_id: params[:id])
      render json: { data: WorkspaceSerializer.call(membership.workspace, role: membership.role) }
    rescue ActiveRecord::RecordNotFound
      render json: { error: { code: "not_found", message: "Workspace not found" } }, status: :not_found
    end

    def create
      workspace = Workspace.new(workspace_params)
      workspace.handle = generate_handle(workspace) if workspace.handle.blank?
      Workspaces::Provisioner.call(workspace: workspace, user: @user)

      render json: { data: WorkspaceSerializer.call(workspace, role: "owner") }, status: :created
    rescue ActiveRecord::RecordInvalid => error
      render_creation_error(error.record)
    rescue ActiveRecord::RecordNotUnique => error
      raise unless Workspaces::Provisioner.handle_conflict?(error)

      workspace.errors.add(:handle, :taken)
      render_creation_error(workspace)
    end

    private

    def render_creation_error(record)
      render json: {
        error: {
          code: "validation_error",
          message: "Validation failed",
          details: record.errors
        }
      }, status: :unprocessable_content
    end

    def set_user
      @user = @current_user
    end

    def workspace_params
      if params.key?(:workspace)
        params.require(:workspace).permit(:name, :handle, :plan)
      else
        params.permit(:name, :handle, :plan)
      end
    end

    def generate_handle(workspace)
      base = workspace.name.to_s.strip
      handle = base.parameterize
      handle = "workspace" if handle.blank?
      handle
    end
  end
end
