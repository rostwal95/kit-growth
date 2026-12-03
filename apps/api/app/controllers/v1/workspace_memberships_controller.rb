# frozen_string_literal: true

module V1
  class WorkspaceMembershipsController < BaseController
    require "securerandom"

    def index
      memberships = @workspace.workspace_memberships.includes(:user).order(:created_at)
      render json: { data: memberships.map { |membership| WorkspaceMembershipSerializer.call(membership) } }
    end

    def create
      with_membership_lock do
        role = role_param(default: "member")
        next if performed? || (role == "owner" && reject_owner_change?)

        user = find_or_create_user
        next if performed?

        membership = @workspace.workspace_memberships.find_or_initialize_by(user: user)
        next unless allow_change?(membership, new_role: role)

        status = membership.new_record? ? :created : :ok
        membership.created_at ||= Time.current
        save_membership(membership, role, status: status)
      end
    end

    def update
      with_membership_lock do
        membership = @workspace.workspace_memberships.find(params[:id])
        role = role_param(default: nil)
        next if performed? || !allow_change?(membership, new_role: role)

        save_membership(membership, role)
      end
    end

    def destroy
      with_membership_lock do
        membership = @workspace.workspace_memberships.find(params[:id])
        next unless allow_change?(membership, new_role: nil)

        membership.destroy!
        head :no_content
      end
    end

    private

    def with_membership_lock
      @workspace.with_lock do
        @workspace_membership = @workspace.workspace_memberships.find_by(user: @current_user)
        require_workspace_admin!
        yield unless performed?
      end
    end

    def save_membership(membership, role, status: :ok)
      if membership.update(role: role)
        render json: { data: WorkspaceMembershipSerializer.call(membership) }, status: status
      else
        render_validation_errors(membership)
      end
    end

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
      render_error(code: "validation_error", message: "User could not be created", status: :unprocessable_content)
      nil
    end

    def role_param(default:)
      role = params[:role] || params.dig(:membership, :role) || default
      role = role.to_s.strip.downcase
      return role if WorkspaceMembership::VALID_ROLES.include?(role)

      render_error(code: "invalid_role", message: "role must be one of: #{WorkspaceMembership::VALID_ROLES.join(", ")}", status: :bad_request)
      nil
    end

    def allow_change?(membership, new_role:)
      if (membership.role == "owner" || new_role == "owner") && reject_owner_change?
        return false
      end
      return true unless membership.role == "owner" && new_role != "owner"
      return true if @workspace.workspace_memberships.where(role: "owner").count > 1

      render_error(code: "last_owner", message: "Workspace must have at least one owner", status: :unprocessable_content)
      false
    end

    def reject_owner_change?
      return false if @workspace_membership.role == "owner"

      render_error(code: "workspace_owner_required", message: "Only a workspace owner can manage ownership", status: :forbidden)
      true
    end
  end
end
