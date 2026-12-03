# frozen_string_literal: true

class AddSubscriberStatusTransitionTimes < ActiveRecord::Migration[8.1]
  def change
    add_column :subscribers, :unsubscribed_at, :datetime
    add_column :subscribers, :bounced_at, :datetime
    add_index :subscribers, %i[workspace_id unsubscribed_at], where: "unsubscribed_at IS NOT NULL"
    add_index :subscribers, %i[workspace_id bounced_at], where: "bounced_at IS NOT NULL"
  end
end
