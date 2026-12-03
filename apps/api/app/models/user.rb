# frozen_string_literal: true

class User < ApplicationRecord
  has_many :workspace_memberships, dependent: :destroy
  has_many :workspaces, through: :workspace_memberships
  has_many :api_access_tokens, dependent: :destroy

  has_secure_password
  normalizes :email, with: ->(email) { email.strip.downcase }

  validates :email, presence: true, uniqueness: true
  validates :password, presence: true, length: { minimum: 6 }, on: :create
  validates :password, length: { minimum: 6 }, allow_nil: true

  def ensure_default_workspace!
    with_lock do
      existing = workspaces.order(:created_at, :id).first
      next existing if existing

      base = name.presence || email.to_s.split("@").first.presence || "Workspace"
      handle = generate_unique_handle(base)
      provision_default_workspace(base, handle)
    rescue ActiveRecord::RecordInvalid, ActiveRecord::RecordNotUnique => error
      # The other signup can win before validation or between validation and INSERT.
      raise unless Workspaces::Provisioner.handle_conflict?(error)

      provision_default_workspace(base, "#{handle}-#{SecureRandom.hex(8)}")
    end
  end

  private

  def provision_default_workspace(base, handle)
    Workspace.transaction(requires_new: true) do
      workspace = Workspace.new(name: "#{base} Workspace", handle: handle)
      Workspaces::Provisioner.call(workspace: workspace, user: self)
    end
  end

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
