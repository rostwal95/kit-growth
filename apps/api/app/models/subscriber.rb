# frozen_string_literal: true

require "uri"

class Subscriber < ApplicationRecord
  belongs_to :workspace
  has_many :subscriber_tags, dependent: :destroy
  has_many :tags, through: :subscriber_tags
  has_many :purchases, dependent: :nullify
  has_many :broadcast_recipients, dependent: :destroy
  has_many :form_submissions, dependent: :nullify

  enum :status, {
    active: "active",
    pending_confirmation: "pending_confirmation",
    unsubscribed: "unsubscribed",
    bounced: "bounced"
  }, default: "active", validate: true

  before_validation :normalize_email
  before_save :stamp_status_transition, if: :will_save_change_to_status?

  validates :email, presence: true
  validates :email, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :status, presence: true

  def save_contact(attributes)
    return update(attributes) if new_record?

    with_lock do
      requested_status = attributes[:status].to_s
      if bounced? || (!active? && requested_status == "active") || requested_status == "pending_confirmation"
        attributes = attributes.except(:status, "status")
      end
      update(attributes)
    end
  end

  private

  def stamp_status_transition
    self.unsubscribed_at = Time.current if unsubscribed?
    self.bounced_at = Time.current if bounced?
  end

  def normalize_email
    return if email.blank?

    self.email = email.to_s.strip.downcase
  end
end
