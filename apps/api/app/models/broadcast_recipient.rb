# frozen_string_literal: true

class BroadcastRecipient < ApplicationRecord
  belongs_to :send_batch, class_name: "BroadcastSendBatch"
  belongs_to :subscriber

  validates :email, presence: true
  validates :status, presence: true
end
