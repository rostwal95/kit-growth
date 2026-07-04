# frozen_string_literal: true

class AddLandingPageIdToFormSubmissions < ActiveRecord::Migration[8.1]
  def change
    add_reference :form_submissions, :landing_page, foreign_key: true, type: :uuid
    add_index :form_submissions, [:landing_page_id, :occurred_at], order: { occurred_at: :desc }
  end
end
