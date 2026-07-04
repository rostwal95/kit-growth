# frozen_string_literal: true

class CreatePlatformTables < ActiveRecord::Migration[8.1]
  def change
    create_table :media_assets, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :kind, null: false
      t.text :storage_key
      t.text :url, null: false
      t.text :thumbnail_url
      t.jsonb :meta, null: false, default: {}
      t.datetime :created_at, null: false
    end

    create_table :daily_rollups, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.date :day, null: false
      t.text :metric, null: false
      t.jsonb :dimensions, null: false, default: {}
      t.bigint :value, null: false, default: 0
      t.datetime :created_at, null: false
    end

    add_index :daily_rollups, [:workspace_id, :day, :metric, :dimensions], unique: true, name: "index_daily_rollups_unique"
    add_index :daily_rollups, [:workspace_id, :day, :metric]
    add_index :daily_rollups, :dimensions, using: :gin

    create_table :products, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :description
      t.text :status, null: false, default: "draft"
      t.integer :price_cents, null: false, default: 0
      t.text :currency, null: false, default: "USD"
      t.text :checkout_url
      t.datetime :created_at, null: false
    end

    add_index :products, [:workspace_id, :status]

    create_table :purchases, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.references :product, null: false, foreign_key: true, type: :uuid
      t.references :subscriber, foreign_key: true, type: :uuid
      t.integer :amount_cents, null: false
      t.text :currency, null: false
      t.text :provider
      t.text :provider_payment_id
      t.datetime :occurred_at, null: false
      t.datetime :created_at, null: false
    end

    add_index :purchases, [:workspace_id, :occurred_at], order: { occurred_at: :desc }
    add_index :purchases, [:product_id, :occurred_at], order: { occurred_at: :desc }
    add_index :purchases, [:subscriber_id, :occurred_at], order: { occurred_at: :desc }

    create_table :recommendations, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :recommended_creator_name
      t.text :recommended_creator_url
      t.text :status, null: false, default: "active"
      t.datetime :created_at, null: false
    end

    create_table :integrations, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :provider, null: false
      t.text :status, null: false, default: "connected"
      t.jsonb :credentials, null: false, default: {}
      t.jsonb :meta, null: false, default: {}
      t.datetime :created_at, null: false
    end

    add_index :integrations, [:workspace_id, :provider], unique: true

    create_table :webhook_endpoints, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :url, null: false
      t.text :secret, null: false
      t.text :events, array: true, null: false
      t.text :status, null: false, default: "active"
      t.datetime :created_at, null: false
    end

    create_table :notifications, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.references :user, null: false, foreign_key: true, type: :uuid
      t.text :kind, null: false
      t.text :title, null: false
      t.text :body
      t.jsonb :data, null: false, default: {}
      t.datetime :read_at
      t.datetime :created_at, null: false
    end

    add_index :notifications, [:user_id, :created_at], order: { created_at: :desc }
    add_index :notifications, [:user_id, :read_at]

    create_table :idempotency_keys, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :key, null: false
      t.text :request_fingerprint
      t.jsonb :response
      t.datetime :expires_at
      t.datetime :created_at, null: false
    end

    add_index :idempotency_keys, [:workspace_id, :key], unique: true
    add_index :idempotency_keys, :expires_at
  end
end
