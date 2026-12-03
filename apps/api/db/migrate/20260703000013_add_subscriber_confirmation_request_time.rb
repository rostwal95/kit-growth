# frozen_string_literal: true

class AddSubscriberConfirmationRequestTime < ActiveRecord::Migration[8.0]
  def change
    add_column :subscribers, :confirmation_requested_at, :datetime
  end
end
