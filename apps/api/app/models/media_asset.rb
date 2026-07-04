# frozen_string_literal: true

class MediaAsset < ApplicationRecord
  belongs_to :workspace

  validates :kind, presence: true
  validates :url, presence: true
end
