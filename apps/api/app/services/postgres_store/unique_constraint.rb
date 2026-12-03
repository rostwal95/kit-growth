# frozen_string_literal: true

module PostgresStore
  module UniqueConstraint
    def self.violated?(error, name)
      cause = error.cause
      cause.is_a?(PG::UniqueViolation) && cause.result&.error_field(PG::Result::PG_DIAG_CONSTRAINT_NAME) == name
    end
  end
end
