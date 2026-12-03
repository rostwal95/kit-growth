# frozen_string_literal: true

class PinWelcomeSequenceDeliveries < ActiveRecord::Migration[8.1]
  class LegacyReceipt < ActiveRecord::Base
    self.table_name = "welcome_sequence_deliveries"
  end

  class DeliveryAttempt < ActiveRecord::Base
    self.table_name = "welcome_sequence_delivery_attempts"
  end

  def up
    add_column :welcome_sequence_deliveries, :fixture_version, :string
    add_column :welcome_sequence_deliveries, :fixture_bodies, :jsonb
    add_column :welcome_sequence_deliveries, :fixture_sha256, :string
    add_column :welcome_sequence_deliveries, :evidence_digest, :string
    add_column :welcome_sequence_deliveries, :repair_outcome, :jsonb
    add_reference :welcome_sequence_deliveries, :parent_receipt, type: :uuid,
      foreign_key: { to_table: :welcome_sequence_deliveries, on_delete: :cascade }, index: { unique: true }
    remove_check_constraint :welcome_sequence_deliveries, name: "welcome_sequence_delivery_kind"
    add_check_constraint :welcome_sequence_deliveries, "kind IN ('baseline', 'sample_signup', 'simulation', 'repair')",
      name: "welcome_sequence_delivery_kind"

    create_table :welcome_sequence_delivery_attempts, id: :uuid do |t|
      t.references :welcome_sequence_delivery, type: :uuid, null: false, index: false,
        foreign_key: { on_delete: :cascade }
      t.uuid :request_id
      t.integer :number, null: false
      t.string :operation, null: false
      t.string :status, null: false
      t.datetime :queued_at, null: false
      t.datetime :last_dispatched_at
      t.datetime :processed_at
      t.string :error_code
      t.integer :event_count, null: false, default: 0
      t.integer :duplicate_count, null: false, default: 0
      t.integer :queue_age_ms
      t.integer :processing_ms
    end
    add_index :welcome_sequence_delivery_attempts, [:welcome_sequence_delivery_id, :number], unique: true
    add_index :welcome_sequence_delivery_attempts, [:welcome_sequence_delivery_id, :request_id], unique: true
    add_index :welcome_sequence_delivery_attempts, :queued_at, where: "status = 'queued'",
      name: "index_pending_welcome_sequence_attempts"
    add_check_constraint :welcome_sequence_delivery_attempts, "status IN ('queued', 'processed', 'failed')",
      name: "welcome_sequence_attempt_status"
    add_check_constraint :welcome_sequence_delivery_attempts, "operation IN ('delivery', 'replay')",
      name: "welcome_sequence_attempt_operation"

    LegacyReceipt.reset_column_information
    DeliveryAttempt.reset_column_information
    LegacyReceipt.find_each do |receipt|
      pin_legacy_receipt(receipt)
    end

    %i[fixture_version fixture_bodies fixture_sha256].each do |column|
      change_column_null :welcome_sequence_deliveries, column, false
    end
  end

  def down
    raise ActiveRecord::IrreversibleMigration, "Pinned repair receipts and attempt history cannot be rolled back without data loss"
  end

  private

  def pin_legacy_receipt(receipt)
    fixture = WelcomeSequenceHealth::FixtureDelivery.new(receipt)
    version = WelcomeSequenceHealth::FixtureDelivery::VERSION
    bodies = fixture.bodies
    receipt.update!(fixture_version: version, fixture_bodies: bodies,
      fixture_sha256: WelcomeSequenceHealth::FixtureDelivery.digest(version, bodies))

    current = receipt.slice(:status, :queued_at, :processed_at, :error_code, :event_count, :duplicate_count,
      :queue_age_ms, :processing_ms)
    number = receipt.status == "queued" ? receipt.attempt_count + 1 : [receipt.attempt_count, 1].max
    DeliveryAttempt.create!(**current.symbolize_keys, welcome_sequence_delivery_id: receipt.id, number: number,
      operation: number == 1 ? "delivery" : "replay")
  end
end
