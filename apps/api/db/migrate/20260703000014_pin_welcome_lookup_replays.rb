# frozen_string_literal: true

class PinWelcomeLookupReplays < ActiveRecord::Migration[8.1]
  def up
    add_column :welcome_sequence_deliveries, :repair_fixture_id, :string
    add_column :welcome_sequence_deliveries, :fixture_plan, :jsonb
    add_column :welcome_sequence_deliveries, :resolved_fixture_bodies, :jsonb
    add_column :welcome_sequence_deliveries, :lookup_trace, :jsonb

    remove_index :welcome_sequence_deliveries, :parent_receipt_id
    add_index :welcome_sequence_deliveries, [:parent_receipt_id, :repair_fixture_id], unique: true,
      name: "index_welcome_repairs_on_signup_and_fixture"
    add_check_constraint :welcome_sequence_deliveries,
      "(fixture_plan IS NULL) = (repair_fixture_id IS NULL) AND (resolved_fixture_bodies IS NULL) = (lookup_trace IS NULL)",
      name: "welcome_lookup_replay_complete"
  end

  def down
    raise ActiveRecord::IrreversibleMigration, "Several immutable lookup attempts can refer to the same signup"
  end
end
