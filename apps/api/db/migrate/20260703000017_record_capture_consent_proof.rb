# frozen_string_literal: true

class RecordCaptureConsentProof < ActiveRecord::Migration[8.1]
  def change
    add_column :subscribers, :confirmed_at, :datetime
    add_reference :subscribers, :confirmation_submission, type: :uuid,
      foreign_key: { to_table: :form_submissions, on_delete: :nullify }
  end
end
