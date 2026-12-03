# frozen_string_literal: true

module V1
  class AuthController < ApplicationController
    require "securerandom"

    MAGIC_LINK_TTL = 30.minutes

    before_action :authenticate_api_user!, only: %i[current logout]

    def magic_link
      email = normalized_email
      if email.blank?
        return render_error(code: "invalid_email", message: "Email is required", status: :bad_request)
      end

      user = find_magic_link_user(email)
      if user.new_record?
        return render json: {
          error: { code: "validation_error", message: "Validation failed", details: user.errors }
        }, status: :unprocessable_content
      end

      token = MagicLinkToken.issue_for(user, ttl: MAGIC_LINK_TTL)
      payload = { status: "ok" }
      if Rails.env.development? || Rails.env.test?
        payload[:debug_token] = token
        payload[:debug_user_id] = user.id
      end
      render json: payload, status: :accepted
    end

    def verify_magic_link
      token = params[:token] || params.dig(:auth, :token)
      if token.blank?
        return render_error(code: "missing_parameter", message: "token is required", status: :bad_request)
      end

      record = MagicLinkToken.consume(token)
      return render_error(code: "invalid_token", message: "Token is invalid or expired", status: :unauthorized) unless record

      user = record.user
      user.ensure_default_workspace!
      render json: { data: issue_api_session(user) }
    end

    def logout
      @current_access_token.revoke!
      head :no_content
    end

    def current
      @current_user.ensure_default_workspace!
      render json: {
        data: {
          user: UserSerializer.call(@current_user),
          workspaces: workspace_payloads(@current_user)
        }
      }
    end

    private

    def find_magic_link_user(email)
      User.find_by(email: email) || User.create_or_find_by!(email: email) do |user|
        user.password = SecureRandom.base64(18)
      end
    rescue ActiveRecord::RecordInvalid => error
      # The validation can also see the competing insert before our INSERT.
      record = error.record
      return User.uncached { User.find_by(email: email) } || record if record.errors.of_kind?(:email, :taken)

      record
    end

    def normalized_email
      email = params[:email] || params.dig(:auth, :email)
      email.to_s.strip.downcase
    end

    def workspace_payloads(user)
      user.workspace_memberships.includes(:workspace).map do |membership|
        WorkspaceSerializer.call(membership.workspace, role: membership.role)
      end
    end

    def render_error(code:, message:, status:)
      render json: { error: { code: code, message: message } }, status: status
    end
  end
end
