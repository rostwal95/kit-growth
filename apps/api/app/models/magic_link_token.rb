# frozen_string_literal: true

class MagicLinkToken < ApplicationRecord
  require "digest"
  require "securerandom"

  belongs_to :user

  validates :token_digest, presence: true
  validates :expires_at, presence: true

  def self.issue_for(user, ttl: 30.minutes)
    token = SecureRandom.urlsafe_base64(32)
    digest = Digest::SHA256.hexdigest(token)
    create!(
      user: user,
      token_digest: digest,
      expires_at: Time.current + ttl,
      created_at: Time.current
    )
    token
  end

  def self.consume(token)
    digest = Digest::SHA256.hexdigest(token.to_s)
    record = find_by(token_digest: digest, used_at: nil)

    record&.with_lock do
      now = Time.current
      next if record.used_at? || record.expires_at <= now

      record.update!(used_at: now)
      record
    end
  end
end
