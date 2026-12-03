# frozen_string_literal: true

class WorkspaceMembership < ApplicationRecord
  belongs_to :workspace
  belongs_to :user

  VALID_ROLES = %w[owner admin member].freeze

  validates :role, inclusion: { in: VALID_ROLES }
end
