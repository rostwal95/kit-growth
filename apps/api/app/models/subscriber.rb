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
    unsubscribed: "unsubscribed",
    bounced: "bounced"
  }, default: "active", validate: true

  before_validation :normalize_email

  validates :email, presence: true
  validates :email, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :status, presence: true

  private

  def normalize_email
    return if email.blank?

    self.email = email.to_s.strip.downcase
  end
end
