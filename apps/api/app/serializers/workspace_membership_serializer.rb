# frozen_string_literal: true

class WorkspaceMembershipSerializer
  class << self
    def call(membership)
      {
        id: membership.id,
        role: membership.role,
        created_at: membership.created_at&.iso8601,
        user: UserSerializer.call(membership.user)
      }
    end
  end
end
