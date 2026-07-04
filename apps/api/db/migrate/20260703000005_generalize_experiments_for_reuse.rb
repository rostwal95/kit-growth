# frozen_string_literal: true

class GeneralizeExperimentsForReuse < ActiveRecord::Migration[8.1]
  def change
    add_column :experiments, :eligibility_event_name, :text, null: false, default: "workspace_created"
    add_column :experiments, :conversion_event_name, :text, null: false, default: "capture_published"
    add_column :experiments, :attribution_window_hours, :integer, null: false, default: 24
    add_column :experiments, :exclude_prior_conversion, :boolean, null: false, default: true

    add_check_constraint :experiments,
      "attribution_window_hours > 0",
      name: "experiments_attribution_window_positive"
  end
end
