# frozen_string_literal: true

class WebhookEndpoint < ApplicationRecord
  belongs_to :workspace

  validates :url, presence: true
  validates :secret, presence: true
  validates :events, presence: true
  validates :status, presence: true
end
