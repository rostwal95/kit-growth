# frozen_string_literal: true

class PersistBroadcastApprovals < ActiveRecord::Migration[8.1]
  def up
    add_column :broadcast_send_batches, :run_at, :datetime
    add_column :broadcast_send_batches, :approved_content, :jsonb
    add_column :broadcast_send_batches, :last_enqueued_at, :datetime
    add_column :broadcast_send_batches, :processing_token, :uuid
    add_column :broadcast_send_batches, :skipped_count, :integer, default: 0, null: false

    execute <<~SQL
      UPDATE broadcast_send_batches AS batches
      SET run_at = batches.created_at,
          approved_content = jsonb_build_object(
            'subject', broadcasts.subject,
            'document', broadcasts.document,
            'from_name', broadcasts.from_name,
            'from_email', broadcasts.from_email,
            'preview_text', broadcasts.preview_text
          )
      FROM broadcasts
      WHERE broadcasts.id = batches.broadcast_id
    SQL

    change_column_null :broadcast_send_batches, :run_at, false
    change_column_null :broadcast_send_batches, :approved_content, false
    add_index :broadcast_send_batches, [:status, :run_at]
  end

  def down
    remove_index :broadcast_send_batches, [:status, :run_at]
    remove_columns :broadcast_send_batches, :run_at, :approved_content, :last_enqueued_at,
      :processing_token, :skipped_count
  end
end
