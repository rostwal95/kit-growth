# frozen_string_literal: true

class RecordWelcomeRepairReviews < ActiveRecord::Migration[8.1]
  def change
    # Keep the opaque reviewer ID on the audit trail if the account is removed.
    add_column :welcome_sequence_deliveries, :reviewed_by_user_id, :uuid
    add_column :welcome_sequence_deliveries, :reviewed_at, :datetime
    add_index :welcome_sequence_deliveries, [:welcome_sequence_monitor_id, :connection_id, :received_at, :id],
      name: "index_welcome_receipts_for_history"
  end
end
