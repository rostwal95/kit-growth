# frozen_string_literal: true

class UserSerializer
  class << self
    def call(user)
      {
        id: user.id,
        email: user.email,
        name: user.name,
        created_at: user.created_at&.iso8601
      }
    end
  end
end
