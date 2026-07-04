# frozen_string_literal: true

class AddBroadcastDeliveryLeases < ActiveRecord::Migration[8.1]
  def change
    add_column :broadcast_send_batches, :processing_started_at, :datetime
    add_column :broadcast_send_batches, :completed_at, :datetime
    add_column :broadcast_recipients, :delivery_started_at, :datetime
    add_column :broadcast_recipients, :delivered_at, :datetime

    add_index :broadcast_send_batches, [:status, :processing_started_at]
    add_index :broadcast_recipients, [:status, :delivery_started_at]
  end
end
