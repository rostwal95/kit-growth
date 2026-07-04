# frozen_string_literal: true

module AuthHelpers
  def create_user(email: nil, password: "password123")
    User.create!(
      email: email || "user-#{SecureRandom.hex(6)}@example.com",
      name: "Test User",
      password: password
    )
  end

  def add_membership(user:, workspace:, role: "owner")
    WorkspaceMembership.create!(user: user, workspace: workspace, role: role, created_at: Time.current)
  end

  def bearer_headers(user:, workspace: nil)
    _, raw_token = ApiAccessToken.issue_for(user)
    { "Authorization" => "Bearer #{raw_token}" }.tap do |headers|
      headers["X-Workspace-ID"] = workspace.id if workspace
    end
  end
end
