# frozen_string_literal: true

class Notification < ApplicationRecord
  belongs_to :workspace
  belongs_to :user

  validates :kind, presence: true
  validates :title, presence: true
end
