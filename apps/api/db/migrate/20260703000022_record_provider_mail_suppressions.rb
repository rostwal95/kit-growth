# frozen_string_literal: true

class RecordProviderMailSuppressions < ActiveRecord::Migration[8.1]
  def change
    add_column :subscribers, :complained_at, :datetime
    add_index :broadcast_recipients, :provider_message_id, where: "provider_message_id IS NOT NULL"
  end
end
