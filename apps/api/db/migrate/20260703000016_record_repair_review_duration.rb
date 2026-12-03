# frozen_string_literal: true

class RecordRepairReviewDuration < ActiveRecord::Migration[8.1]
  def change
    add_column :welcome_sequence_deliveries, :review_duration_ms, :integer
    add_check_constraint :welcome_sequence_deliveries, "review_duration_ms BETWEEN 0 AND 86400000",
      name: "welcome_review_duration_in_range"
  end
end
