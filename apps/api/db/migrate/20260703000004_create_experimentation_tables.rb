# frozen_string_literal: true

class CreateExperimentationTables < ActiveRecord::Migration[8.1]
  def change
    create_table :feature_flags, id: :uuid do |t|
      t.text :key, null: false
      t.boolean :enabled, null: false, default: false
      t.boolean :kill_switch, null: false, default: false
      t.jsonb :rules, null: false, default: {}
      t.timestamps
    end
    add_index :feature_flags, :key, unique: true

    create_table :experiments, id: :uuid do |t|
      t.text :key, null: false
      t.text :name, null: false
      t.text :hypothesis, null: false
      t.text :status, null: false, default: "draft"
      t.text :unit_type, null: false, default: "workspace"
      t.text :feature_flag_key, null: false
      t.text :metric_contract_key, null: false
      t.integer :allocation_version, null: false, default: 1
      t.integer :minimum_sample_size, null: false, default: 20
      t.datetime :starts_at
      t.datetime :ends_at
      t.timestamps
    end
    add_index :experiments, :key, unique: true
    add_check_constraint :experiments,
      "status IN ('draft', 'running', 'paused', 'completed')",
      name: "experiments_status_valid"
    add_check_constraint :experiments, "unit_type = 'workspace'", name: "experiments_unit_type_valid"
    add_check_constraint :experiments, "allocation_version > 0", name: "experiments_allocation_version_positive"
    add_check_constraint :experiments, "minimum_sample_size > 0", name: "experiments_minimum_sample_size_positive"

    create_table :experiment_variants, id: :uuid do |t|
      t.references :experiment, null: false, foreign_key: true, type: :uuid
      t.text :key, null: false
      t.text :name, null: false
      t.integer :allocation_weight, null: false
      t.boolean :control, null: false, default: false
      t.jsonb :configuration, null: false, default: {}
      t.timestamps
    end
    add_index :experiment_variants, [:experiment_id, :key], unique: true
    add_check_constraint :experiment_variants,
      "allocation_weight > 0 AND allocation_weight <= 10000",
      name: "experiment_variants_weight_valid"

    create_table :experiment_assignments, id: :uuid do |t|
      t.references :experiment, null: false, foreign_key: true, type: :uuid
      t.references :experiment_variant, null: false, foreign_key: true, type: :uuid
      t.text :unit_type, null: false
      t.uuid :unit_id, null: false
      t.integer :allocation_version, null: false
      t.datetime :eligible_at, null: false
      t.datetime :assigned_at, null: false
      t.datetime :exposed_at
      t.timestamps
    end
    add_index :experiment_assignments,
      [:experiment_id, :unit_type, :unit_id],
      unique: true,
      name: "index_experiment_assignments_on_experiment_and_unit"
    add_index :experiment_assignments, [:experiment_id, :experiment_variant_id]
    add_check_constraint :experiment_assignments,
      "allocation_version > 0",
      name: "experiment_assignments_allocation_version_positive"

    create_table :growth_readouts, id: :uuid do |t|
      t.references :experiment, null: false, foreign_key: true, type: :uuid
      t.datetime :window_start, null: false
      t.datetime :window_end, null: false
      t.text :status, null: false
      t.jsonb :results, null: false, default: {}
      t.jsonb :limitations, null: false, default: []
      t.datetime :generated_at, null: false
      t.timestamps
    end
    add_index :growth_readouts, [:experiment_id, :generated_at]
    add_check_constraint :growth_readouts,
      "status IN ('insufficient_evidence', 'directional', 'decision_ready')",
      name: "growth_readouts_status_valid"
    add_check_constraint :growth_readouts,
      "window_end >= window_start",
      name: "growth_readouts_window_valid"
  end
end
