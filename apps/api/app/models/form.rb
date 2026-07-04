# frozen_string_literal: true

class Form < ApplicationRecord
  belongs_to :workspace
  has_many :form_submissions, dependent: :destroy

  DISPLAY_MODES = %w[
    inline
    modal
    popup
    slide-in
    sticky-bar
    full-screen
  ].freeze

  enum :status, {
    draft: "draft",
    published: "published",
    archived: "archived"
  }, default: "draft", validate: true

  before_validation :normalize_display_mode

  validates :name, presence: true
  validates :status, presence: true
  validates :display_mode, presence: true
  validates :display_mode, inclusion: { in: DISPLAY_MODES }
  validates :document, presence: true

  private

  def normalize_display_mode
    return if display_mode.blank?

    normalized = display_mode.to_s.strip.downcase.tr("_", "-").gsub(" ", "-")
    self.display_mode = normalized
  end
end
