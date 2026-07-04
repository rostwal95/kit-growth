# frozen_string_literal: true

class FormSubmission < ApplicationRecord
  belongs_to :workspace
  belongs_to :form, optional: true
  belongs_to :landing_page, optional: true
  belongs_to :subscriber, optional: true

  validates :occurred_at, presence: true

  validate :source_present

  private

  def source_present
    return if form_id.present? || landing_page_id.present?

    errors.add(:base, "Submission must reference a form or landing page")
  end
end
