# frozen_string_literal: true

class Broadcast < ApplicationRecord
  belongs_to :workspace
  has_many :broadcast_send_batches, dependent: :destroy
  has_many :broadcast_recipients, through: :broadcast_send_batches

  before_validation :normalize_send_times

  enum :status, {
    draft: "draft",
    scheduled: "scheduled",
    sending: "sending",
    sent: "sent",
    failed: "failed"
  }, default: "draft", validate: true

  validates :name, presence: true
  validates :subject, presence: true, unless: :draft?
  validates :from_email, format: { with: /\A[^@,<>;[:space:][:cntrl:]]+@[^@,<>;[:space:][:cntrl:]]+\z/ }, allow_blank: true
  validates :document, presence: true

  private

  def normalize_send_times
    if status == "sent" && sent_at.blank?
      self.sent_at = Time.current
    end
    if status == "scheduled" && scheduled_for.blank?
      self.scheduled_for = Time.current
    end
  end
end
