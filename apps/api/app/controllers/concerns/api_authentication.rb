# frozen_string_literal: true

module ApiAuthentication
  extend ActiveSupport::Concern

  private

  def authenticate_api_user!
    @current_access_token = ApiAccessToken.authenticate(bearer_token)
    @current_user = @current_access_token&.user
    return if @current_user

    render json: {
      error: {
        code: "unauthorized",
        message: "A valid bearer token is required"
      }
    }, status: :unauthorized
  end

  def bearer_token
    scheme, token = request.authorization.to_s.split(" ", 2)
    return unless scheme&.casecmp("Bearer")&.zero?

    token.presence
  end

  def issue_api_session(user)
    access_token, raw_token = ApiAccessToken.issue_for(user)
    {
      user: UserSerializer.call(user),
      workspaces: user.workspace_memberships.includes(:workspace).map do |membership|
        WorkspaceSerializer.call(membership.workspace, role: membership.role)
      end,
      access_token: raw_token,
      access_token_expires_at: access_token.expires_at.utc.iso8601
    }
  end
end
