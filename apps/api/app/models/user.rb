# frozen_string_literal: true

class User < ApplicationRecord
  has_many :workspace_memberships, dependent: :destroy
  has_many :workspaces, through: :workspace_memberships
  has_many :api_access_tokens, dependent: :destroy

  has_secure_password

  validates :email, presence: true, uniqueness: true
  validates :password, presence: true, length: { minimum: 6 }, on: :create
  validates :password, length: { minimum: 6 }, allow_nil: true

  def ensure_default_workspace!
    return workspaces.first if workspaces.exists?

    base = name.presence || email.to_s.split("@").first
    base = "Workspace" if base.blank?
    workspace_name = "#{base} Workspace"
    handle = generate_unique_handle(base)

    workspace = Workspace.create!(name: workspace_name, handle: handle)
    WorkspaceMembership.create!(
      workspace: workspace,
      user: self,
      role: "owner",
      created_at: Time.current
    )
    workspace
  end

  private

  def generate_unique_handle(base)
    candidate = base.to_s.parameterize
    candidate = "workspace" if candidate.blank?
    handle = candidate
    counter = 1

    while Workspace.exists?(handle: handle)
      counter += 1
      handle = "#{candidate}-#{counter}"
    end

    handle
  end
end
