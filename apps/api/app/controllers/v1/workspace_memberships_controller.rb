# frozen_string_literal: true

module V1
  class WorkspaceMembershipsController < BaseController
    require "securerandom"

    VALID_ROLES = %w[owner admin member].freeze

    before_action :require_workspace_admin!, except: :index

    def index
      memberships = @workspace.workspace_memberships.includes(:user).order(:created_at)
      render json: { data: memberships.map { |membership| WorkspaceMembershipSerializer.call(membership) } }
    end

    def create
      user = find_or_create_user
      return if performed?

      membership = WorkspaceMembership.find_or_initialize_by(workspace: @workspace, user: user)
      role = role_param(default: "member")
      return if performed?

      membership.role = role
      membership.created_at ||= Time.current

      if membership.save
        status = membership.previous_changes.key?("id") ? :created : :ok
        render json: { data: WorkspaceMembershipSerializer.call(membership) }, status: status
      else
        render_validation_errors(membership)
      end
    end

    def update
      membership = @workspace.workspace_memberships.find(params[:id])
      role = role_param(default: nil)
      return if performed?

      return if prevent_last_owner_change?(membership, new_role: role)

      if membership.update(role: role)
        render json: { data: WorkspaceMembershipSerializer.call(membership) }
      else
        render_validation_errors(membership)
      end
    end

    def destroy
      membership = @workspace.workspace_memberships.find(params[:id])
      return if prevent_last_owner_change?(membership, removing: true)

      membership.destroy
      head :no_content
    end

    private

    def find_or_create_user
      user_id = params[:user_id] || params.dig(:membership, :user_id)
      email = params[:email] || params.dig(:membership, :email)

      if user_id.present?
        return User.find_by(id: user_id) || render_error(code: "not_found", message: "User not found", status: :not_found)
      end

      email = email.to_s.strip.downcase
      if email.blank?
        render_error(code: "missing_parameter", message: "user_id or email is required", status: :bad_request)
        return nil
      end

      user = User.find_or_initialize_by(email: email)
      if user.new_record?
        user.password = SecureRandom.base64(18)
      end
      user.save!
      user
    rescue ActiveRecord::RecordInvalid
      render_error(code: "validation_error", message: "User could not be created", status: :unprocessable_entity)
      nil
    end

    def role_param(default:)
      role = params[:role] || params.dig(:membership, :role) || default
      role = role.to_s.strip.downcase
      return role if VALID_ROLES.include?(role)

      render_error(code: "invalid_role", message: "role must be one of: #{VALID_ROLES.join(", ")}", status: :bad_request)
      nil
    end

    def prevent_last_owner_change?(membership, new_role: nil, removing: false)
      return false unless membership.role == "owner"

      owners_count = @workspace.workspace_memberships.where(role: "owner").count
      return false if owners_count > 1

      if removing || (new_role && new_role != "owner")
        render_error(code: "last_owner", message: "Workspace must have at least one owner", status: :unprocessable_entity)
        return true
      end

      false
    end
  end
end
