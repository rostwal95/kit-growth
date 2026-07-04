# frozen_string_literal: true

require "digest"
require "securerandom"

class ApiAccessToken < ApplicationRecord
  DEFAULT_TTL = 7.days
  TOUCH_INTERVAL = 5.minutes

  belongs_to :user

  validates :token_digest, presence: true, uniqueness: true
  validates :expires_at, presence: true

  class << self
    def issue_for(user, ttl: DEFAULT_TTL)
      raw_token = SecureRandom.urlsafe_base64(32)
      record = create!(
        user: user,
        token_digest: digest(raw_token),
        expires_at: ttl.from_now,
        created_at: Time.current
      )
      [record, raw_token]
    end

    def authenticate(raw_token)
      return if raw_token.blank?

      record = includes(:user).find_by(token_digest: digest(raw_token))
      return unless record&.active?

      record.touch(:last_used_at) if record.last_used_at.nil? || record.last_used_at < TOUCH_INTERVAL.ago
      record
    end

    def digest(raw_token)
      Digest::SHA256.hexdigest(raw_token.to_s)
    end
  end

  def active?
    revoked_at.nil? && expires_at.future?
  end

  def revoke!
    update!(revoked_at: Time.current)
  end
end
