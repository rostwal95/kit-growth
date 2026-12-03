# frozen_string_literal: true

class BroadcastSendBatch < ApplicationRecord
  PROCESSING_LEASE = 5.minutes

  belongs_to :workspace
  belongs_to :broadcast
  has_many :broadcast_recipients, foreign_key: :send_batch_id, dependent: :destroy

  before_validation :snapshot_approval, on: :create
  attr_readonly :approved_content, :audience, :run_at

  validates :audience, presence: true
  validates :status, presence: true
  validates :total_recipients, presence: true
  validates :run_at, :approved_content, presence: true

  scope :due, ->(now) {
    queued = where(status: "queued", run_at: ..now)
    queued.where(next_attempt_at: nil).or(queued.where(next_attempt_at: ..now)).or(
      where(status: "sending", processing_started_at: ..(now - PROCESSING_LEASE))
    ).or(where(status: "sending", processing_started_at: nil))
  }

  def approved_html
    approved_content.fetch("rendered_html") { Broadcasts::RenderService.call(approved_content) }
  end

  def self.approval_content_for(broadcast)
    Broadcasts::DeliverySettings.unsubscribe_endpoint
    content = broadcast.slice(:subject, :document, :from_name, :from_email, :preview_text)
      .merge("sender_email" => broadcast.from_email.presence || ENV.fetch("MAILER_FROM", "no-reply@kit.local"))
    content["postal_address"] = Broadcasts::DeliverySettings.postal_address
    content["message_id_domain"] = Broadcasts::DeliverySettings.message_id_domain(content["sender_email"])
    %w[subject from_name].each do |field|
      content[field] = content[field]&.gsub(/[\r\n]+/, " ")&.strip
    end
    content.merge("rendered_html" => Broadcasts::RenderService.call(content))
  end

  private

  def snapshot_approval
    self.run_at ||= Time.current
    self.approved_content ||= self.class.approval_content_for(broadcast)
  end
end
