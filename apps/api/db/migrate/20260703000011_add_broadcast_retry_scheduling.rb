# frozen_string_literal: true

class AddBroadcastRetryScheduling < ActiveRecord::Migration[8.1]
  def change
    add_column :broadcast_send_batches, :next_attempt_at, :datetime
    add_column :broadcast_recipients, :delivery_attempts, :integer, default: 0, null: false
    add_column :broadcast_recipients, :next_attempt_at, :datetime
  end
end
