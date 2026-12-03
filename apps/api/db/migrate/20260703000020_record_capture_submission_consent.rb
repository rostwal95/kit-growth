# frozen_string_literal: true

class RecordCaptureSubmissionConsent < ActiveRecord::Migration[8.1]
  def change
    add_column :form_submissions, :selected_tag_ids, :uuid, array: true, default: [], null: false
    add_column :form_submissions, :confirmation_requested_at, :datetime
    add_column :form_submissions, :confirmed_at, :datetime
  end
end
