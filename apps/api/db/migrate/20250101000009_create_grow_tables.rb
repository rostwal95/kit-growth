# frozen_string_literal: true

class CreateGrowTables < ActiveRecord::Migration[8.1]
  def change
    create_table :templates, id: :uuid do |t|
      t.references :workspace, type: :uuid # Nullable for global templates
      t.text :type, null: false
      t.text :category
      t.text :name, null: false
      t.text :thumbnail_url
      t.jsonb :document, null: false
      t.datetime :created_at, null: false
    end

    create_table :template_favorites, primary_key: [:workspace_id, :template_id] do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.references :template, null: false, foreign_key: true, type: :uuid
      t.datetime :created_at, null: false
    end

    create_table :forms, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :status, null: false, default: "draft"
      t.text :display_mode, null: false
      t.jsonb :document, null: false
      t.jsonb :settings, null: false, default: {}
      t.datetime :published_at
      t.timestamps
    end

    create_table :landing_pages, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.text :name, null: false
      t.text :status, null: false, default: "draft"
      t.jsonb :document, null: false
      t.jsonb :thank_you_document, null: false, default: {}
      t.jsonb :settings, null: false, default: {}
      t.text :slug
      t.datetime :published_at
      t.timestamps
    end

    add_index :landing_pages, [:workspace_id, :slug], unique: true

    create_table :form_submissions, id: :uuid do |t|
      t.references :workspace, null: false, foreign_key: true, type: :uuid
      t.references :form, foreign_key: true, type: :uuid # Nullable if submission is from LP? Design doc says form_id FK.
      # Wait, design doc says form_id FK. But what about Landing Pages?
      # Usually LPs have an embedded form or are the form.
      # Design doc lists form_submissions with form_id.
      # I will stick to design doc. Maybe LPs use the same table or have a hidden form_id.
      # Actually, let's make form_id nullable or add landing_page_id?
      # Design doc: form_submissions has form_id.
      # I'll stick to the doc.
      t.references :subscriber, foreign_key: true, type: :uuid
      t.datetime :occurred_at, null: false
      t.inet :ip
      t.text :user_agent
      t.jsonb :utm
      t.datetime :created_at, null: false
    end

    add_index :form_submissions, [:form_id, :occurred_at], order: { occurred_at: :desc }
    add_index :form_submissions, [:subscriber_id, :occurred_at], order: { occurred_at: :desc }
  end
end
