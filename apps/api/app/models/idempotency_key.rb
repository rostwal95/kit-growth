# frozen_string_literal: true

class IdempotencyKey < ApplicationRecord
  belongs_to :workspace

  validates :key, presence: true
  validates :request_fingerprint, presence: true
  validates :expires_at, presence: true
end
