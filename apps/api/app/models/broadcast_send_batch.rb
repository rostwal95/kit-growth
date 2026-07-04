# frozen_string_literal: true

class BroadcastSendBatch < ApplicationRecord
  belongs_to :workspace
  belongs_to :broadcast
  has_many :broadcast_recipients, foreign_key: :send_batch_id, dependent: :destroy

  validates :audience, presence: true
  validates :status, presence: true
  validates :total_recipients, presence: true
end
