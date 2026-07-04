# frozen_string_literal: true

class LandingPage < ApplicationRecord
  belongs_to :workspace
  has_many :form_submissions, dependent: :nullify

  enum :status, {
    draft: "draft",
    published: "published",
    archived: "archived"
  }, default: "draft", validate: true

  before_validation :ensure_slug

  validates :name, presence: true
  validates :status, presence: true
  validates :document, presence: true
  validates :slug, uniqueness: { scope: :workspace_id }, allow_nil: true

  private

  def ensure_slug
    base = slug.presence || name
    return if base.blank?

    candidate = base.to_s.parameterize
    return if candidate.blank?

    return self.slug = candidate unless slug_taken?(candidate)

    self.slug = unique_slug_for(candidate)
  end

  def slug_taken?(candidate)
    return false unless workspace

    workspace.landing_pages.where.not(id: id).exists?(slug: candidate)
  end

  def unique_slug_for(base)
    loop do
      candidate = "#{base}-#{SecureRandom.hex(3)}"
      return candidate unless slug_taken?(candidate)
    end
  end
end
