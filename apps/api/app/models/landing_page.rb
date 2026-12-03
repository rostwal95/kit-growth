# frozen_string_literal: true

class LandingPage < ApplicationRecord
  PUBLIC_ID = /\A~([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\z/i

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

  def self.find_published!(reference)
    if (match = PUBLIC_ID.match(reference))
      published.find(match[1])
    else
      published.find_by!(legacy_public_slug: reference)
    end
  end

  def public_url
    "/p/~#{id}"
  end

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
