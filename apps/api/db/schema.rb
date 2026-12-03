# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_07_03_000022) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "citext"
  enable_extension "pg_catalog.plpgsql"
  enable_extension "pgcrypto"

  create_table "api_access_tokens", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "user_id", null: false
    t.text "token_digest", null: false
    t.datetime "expires_at", null: false
    t.datetime "last_used_at"
    t.datetime "revoked_at"
    t.datetime "created_at", null: false
    t.index ["revoked_at"], name: "index_api_access_tokens_on_revoked_at"
    t.index ["token_digest"], name: "index_api_access_tokens_on_token_digest", unique: true
    t.index ["user_id", "expires_at"], name: "index_api_access_tokens_on_user_id_and_expires_at"
    t.index ["user_id"], name: "index_api_access_tokens_on_user_id"
  end

  create_table "automation_runs", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "automation_id", null: false
    t.uuid "subscriber_id", null: false
    t.jsonb "state", null: false
    t.text "status", default: "running", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["automation_id"], name: "index_automation_runs_on_automation_id"
    t.index ["subscriber_id"], name: "index_automation_runs_on_subscriber_id"
  end

  create_table "automations", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "status", default: "draft", null: false
    t.jsonb "definition", null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id"], name: "index_automations_on_workspace_id"
  end

  create_table "broadcast_recipients", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "send_batch_id", null: false
    t.uuid "subscriber_id", null: false
    t.citext "email", null: false
    t.text "status", default: "queued", null: false
    t.text "provider_message_id"
    t.datetime "created_at", null: false
    t.datetime "delivery_started_at"
    t.datetime "delivered_at"
    t.integer "delivery_attempts", default: 0, null: false
    t.datetime "next_attempt_at"
    t.index ["provider_message_id"], name: "index_broadcast_recipients_on_provider_message_id", where: "(provider_message_id IS NOT NULL)"
    t.index ["send_batch_id", "status"], name: "index_broadcast_recipients_on_send_batch_id_and_status"
    t.index ["send_batch_id", "subscriber_id"], name: "index_broadcast_recipients_on_send_batch_id_and_subscriber_id", unique: true
    t.index ["send_batch_id"], name: "index_broadcast_recipients_on_send_batch_id"
    t.index ["status", "delivery_started_at"], name: "index_broadcast_recipients_on_status_and_delivery_started_at"
    t.index ["subscriber_id"], name: "index_broadcast_recipients_on_subscriber_id"
  end

  create_table "broadcast_send_batches", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "broadcast_id", null: false
    t.jsonb "audience", null: false
    t.text "status", default: "queued", null: false
    t.integer "total_recipients", null: false
    t.integer "sent_count", default: 0, null: false
    t.integer "failed_count", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "processing_started_at"
    t.datetime "completed_at"
    t.datetime "run_at", null: false
    t.jsonb "approved_content", null: false
    t.datetime "last_enqueued_at"
    t.uuid "processing_token"
    t.integer "skipped_count", default: 0, null: false
    t.datetime "next_attempt_at"
    t.index ["broadcast_id"], name: "index_broadcast_send_batches_on_broadcast_id"
    t.index ["status", "processing_started_at"], name: "idx_on_status_processing_started_at_14ad84de3a"
    t.index ["status", "run_at"], name: "index_broadcast_send_batches_on_status_and_run_at"
    t.index ["workspace_id"], name: "index_broadcast_send_batches_on_workspace_id"
  end

  create_table "broadcasts", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "subject", null: false
    t.text "preview_text"
    t.text "from_name"
    t.text "from_email"
    t.text "status", default: "draft", null: false
    t.jsonb "document", null: false
    t.text "rendered_html"
    t.datetime "scheduled_for"
    t.datetime "sent_at"
    t.datetime "created_at", null: false
    t.index ["workspace_id", "sent_at"], name: "index_broadcasts_on_workspace_id_and_sent_at", order: { sent_at: :desc }
    t.index ["workspace_id", "status"], name: "index_broadcasts_on_workspace_id_and_status"
    t.index ["workspace_id"], name: "index_broadcasts_on_workspace_id"
  end

  create_table "daily_rollups", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.date "day", null: false
    t.text "metric", null: false
    t.jsonb "dimensions", default: {}, null: false
    t.bigint "value", default: 0, null: false
    t.datetime "created_at", null: false
    t.index ["dimensions"], name: "index_daily_rollups_on_dimensions", using: :gin
    t.index ["workspace_id", "day", "metric", "dimensions"], name: "index_daily_rollups_unique", unique: true
    t.index ["workspace_id", "day", "metric"], name: "index_daily_rollups_on_workspace_id_and_day_and_metric"
    t.index ["workspace_id"], name: "index_daily_rollups_on_workspace_id"
  end

  create_table "event_projections", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "event_id", null: false
    t.datetime "projected_at", null: false
    t.index ["workspace_id", "event_id"], name: "index_event_projections_on_workspace_id_and_event_id", unique: true
    t.index ["workspace_id"], name: "index_event_projections_on_workspace_id"
  end

  create_table "events", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.date "day", null: false
    t.datetime "occurred_at", null: false
    t.text "event_type", null: false
    t.uuid "subscriber_id"
    t.text "content_type"
    t.uuid "content_id"
    t.jsonb "properties", default: {}, null: false
    t.integer "schema_version", default: 1, null: false
    t.text "source", default: "api", null: false
    t.text "actor_type"
    t.uuid "actor_id"
    t.text "subject_type"
    t.uuid "subject_id"
    t.uuid "experiment_id"
    t.uuid "variant_id"
    t.index ["subscriber_id"], name: "index_events_on_subscriber_id"
    t.index ["workspace_id", "content_type", "content_id", "day", "occurred_at"], name: "idx_on_workspace_id_content_type_content_id_day_occ_6b0eabafe8", order: { occurred_at: :desc }
    t.index ["workspace_id", "day", "occurred_at"], name: "index_events_on_workspace_id_and_day_and_occurred_at", order: { occurred_at: :desc }
    t.index ["workspace_id", "event_type", "occurred_at"], name: "index_events_on_workspace_id_and_event_type_and_occurred_at"
    t.index ["workspace_id", "experiment_id", "variant_id"], name: "index_events_on_workspace_experiment_variant"
    t.index ["workspace_id", "subscriber_id", "day", "occurred_at"], name: "idx_on_workspace_id_subscriber_id_day_occurred_at_c034a575f1", order: { occurred_at: :desc }
    t.index ["workspace_id"], name: "index_events_on_workspace_id"
    t.check_constraint "schema_version > 0", name: "events_schema_version_positive"
  end

  create_table "experiment_assignments", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "experiment_id", null: false
    t.uuid "experiment_variant_id", null: false
    t.text "unit_type", null: false
    t.uuid "unit_id", null: false
    t.integer "allocation_version", null: false
    t.datetime "eligible_at", null: false
    t.datetime "assigned_at", null: false
    t.datetime "exposed_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["experiment_id", "experiment_variant_id"], name: "idx_on_experiment_id_experiment_variant_id_fb97083fde"
    t.index ["experiment_id", "unit_type", "unit_id"], name: "index_experiment_assignments_on_experiment_and_unit", unique: true
    t.index ["experiment_id"], name: "index_experiment_assignments_on_experiment_id"
    t.index ["experiment_variant_id"], name: "index_experiment_assignments_on_experiment_variant_id"
    t.check_constraint "allocation_version > 0", name: "experiment_assignments_allocation_version_positive"
  end

  create_table "experiment_variants", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "experiment_id", null: false
    t.text "key", null: false
    t.text "name", null: false
    t.integer "allocation_weight", null: false
    t.boolean "control", default: false, null: false
    t.jsonb "configuration", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["experiment_id", "key"], name: "index_experiment_variants_on_experiment_id_and_key", unique: true
    t.index ["experiment_id"], name: "index_experiment_variants_on_experiment_id"
    t.check_constraint "allocation_weight > 0 AND allocation_weight <= 10000", name: "experiment_variants_weight_valid"
  end

  create_table "experiments", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.text "key", null: false
    t.text "name", null: false
    t.text "hypothesis", null: false
    t.text "status", default: "draft", null: false
    t.text "unit_type", default: "workspace", null: false
    t.text "feature_flag_key", null: false
    t.text "metric_contract_key", null: false
    t.integer "allocation_version", default: 1, null: false
    t.integer "minimum_sample_size", default: 20, null: false
    t.datetime "starts_at"
    t.datetime "ends_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.text "eligibility_event_name", default: "workspace_created", null: false
    t.text "conversion_event_name", default: "capture_published", null: false
    t.integer "attribution_window_hours", default: 24, null: false
    t.boolean "exclude_prior_conversion", default: true, null: false
    t.index ["key"], name: "index_experiments_on_key", unique: true
    t.check_constraint "allocation_version > 0", name: "experiments_allocation_version_positive"
    t.check_constraint "attribution_window_hours > 0", name: "experiments_attribution_window_positive"
    t.check_constraint "minimum_sample_size > 0", name: "experiments_minimum_sample_size_positive"
    t.check_constraint "status = ANY (ARRAY['draft'::text, 'running'::text, 'paused'::text, 'completed'::text])", name: "experiments_status_valid"
    t.check_constraint "unit_type = 'workspace'::text", name: "experiments_unit_type_valid"
  end

  create_table "feature_flags", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.text "key", null: false
    t.boolean "enabled", default: false, null: false
    t.boolean "kill_switch", default: false, null: false
    t.jsonb "rules", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["key"], name: "index_feature_flags_on_key", unique: true
  end

  create_table "form_submissions", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "form_id"
    t.uuid "subscriber_id"
    t.datetime "occurred_at", null: false
    t.inet "ip"
    t.text "user_agent"
    t.jsonb "utm"
    t.datetime "created_at", null: false
    t.uuid "landing_page_id"
    t.text "referrer"
    t.uuid "selected_tag_ids", default: [], null: false, array: true
    t.datetime "confirmation_requested_at"
    t.datetime "confirmed_at"
    t.index ["form_id", "occurred_at"], name: "index_form_submissions_on_form_id_and_occurred_at", order: { occurred_at: :desc }
    t.index ["form_id"], name: "index_form_submissions_on_form_id"
    t.index ["landing_page_id", "occurred_at"], name: "index_form_submissions_on_landing_page_id_and_occurred_at", order: { occurred_at: :desc }
    t.index ["landing_page_id"], name: "index_form_submissions_on_landing_page_id"
    t.index ["referrer"], name: "index_form_submissions_on_referrer"
    t.index ["subscriber_id", "occurred_at"], name: "index_form_submissions_on_subscriber_id_and_occurred_at", order: { occurred_at: :desc }
    t.index ["subscriber_id"], name: "index_form_submissions_on_subscriber_id"
    t.index ["workspace_id"], name: "index_form_submissions_on_workspace_id"
  end

  create_table "forms", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "status", default: "draft", null: false
    t.text "display_mode", null: false
    t.jsonb "document", null: false
    t.jsonb "settings", default: {}, null: false
    t.datetime "published_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["workspace_id"], name: "index_forms_on_workspace_id"
  end

  create_table "growth_readouts", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "experiment_id", null: false
    t.datetime "window_start", null: false
    t.datetime "window_end", null: false
    t.text "status", null: false
    t.jsonb "results", default: {}, null: false
    t.jsonb "limitations", default: [], null: false
    t.datetime "generated_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["experiment_id", "generated_at"], name: "index_growth_readouts_on_experiment_id_and_generated_at"
    t.index ["experiment_id"], name: "index_growth_readouts_on_experiment_id"
    t.check_constraint "status = ANY (ARRAY['insufficient_evidence'::text, 'directional'::text, 'decision_ready'::text])", name: "growth_readouts_status_valid"
    t.check_constraint "window_end >= window_start", name: "growth_readouts_window_valid"
  end

  create_table "idempotency_keys", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "key", null: false
    t.text "request_fingerprint"
    t.jsonb "response"
    t.datetime "expires_at"
    t.datetime "created_at", null: false
    t.index ["expires_at"], name: "index_idempotency_keys_on_expires_at"
    t.index ["workspace_id", "key"], name: "index_idempotency_keys_on_workspace_id_and_key", unique: true
    t.index ["workspace_id"], name: "index_idempotency_keys_on_workspace_id"
  end

  create_table "integrations", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "provider", null: false
    t.text "status", default: "connected", null: false
    t.jsonb "credentials", default: {}, null: false
    t.jsonb "meta", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id", "provider"], name: "index_integrations_on_workspace_id_and_provider", unique: true
    t.index ["workspace_id"], name: "index_integrations_on_workspace_id"
  end

  create_table "landing_pages", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "status", default: "draft", null: false
    t.jsonb "document", null: false
    t.jsonb "thank_you_document", default: {}, null: false
    t.jsonb "settings", default: {}, null: false
    t.text "slug"
    t.datetime "published_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.text "legacy_public_slug"
    t.index ["legacy_public_slug"], name: "index_landing_pages_on_legacy_public_slug", unique: true
    t.index ["workspace_id", "slug"], name: "index_landing_pages_on_workspace_id_and_slug", unique: true
    t.index ["workspace_id"], name: "index_landing_pages_on_workspace_id"
  end

  create_table "magic_link_tokens", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "user_id", null: false
    t.text "token_digest", null: false
    t.datetime "expires_at", null: false
    t.datetime "used_at"
    t.datetime "created_at", null: false
    t.index ["expires_at"], name: "index_magic_link_tokens_on_expires_at"
    t.index ["token_digest"], name: "index_magic_link_tokens_on_token_digest", unique: true
    t.index ["user_id"], name: "index_magic_link_tokens_on_user_id"
  end

  create_table "media_assets", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "kind", null: false
    t.text "storage_key"
    t.text "url", null: false
    t.text "thumbnail_url"
    t.jsonb "meta", default: {}, null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id"], name: "index_media_assets_on_workspace_id"
  end

  create_table "notifications", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "user_id", null: false
    t.text "kind", null: false
    t.text "title", null: false
    t.text "body"
    t.jsonb "data", default: {}, null: false
    t.datetime "read_at"
    t.datetime "created_at", null: false
    t.index ["user_id", "created_at"], name: "index_notifications_on_user_id_and_created_at", order: { created_at: :desc }
    t.index ["user_id", "read_at"], name: "index_notifications_on_user_id_and_read_at"
    t.index ["user_id"], name: "index_notifications_on_user_id"
    t.index ["workspace_id"], name: "index_notifications_on_workspace_id"
  end

  create_table "products", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "description"
    t.text "status", default: "draft", null: false
    t.integer "price_cents", default: 0, null: false
    t.text "currency", default: "USD", null: false
    t.text "checkout_url"
    t.datetime "created_at", null: false
    t.index ["workspace_id", "status"], name: "index_products_on_workspace_id_and_status"
    t.index ["workspace_id"], name: "index_products_on_workspace_id"
  end

  create_table "purchases", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "product_id", null: false
    t.uuid "subscriber_id"
    t.integer "amount_cents", null: false
    t.text "currency", null: false
    t.text "provider"
    t.text "provider_payment_id"
    t.datetime "occurred_at", null: false
    t.datetime "created_at", null: false
    t.index ["product_id", "occurred_at"], name: "index_purchases_on_product_id_and_occurred_at", order: { occurred_at: :desc }
    t.index ["product_id"], name: "index_purchases_on_product_id"
    t.index ["subscriber_id", "occurred_at"], name: "index_purchases_on_subscriber_id_and_occurred_at", order: { occurred_at: :desc }
    t.index ["subscriber_id"], name: "index_purchases_on_subscriber_id"
    t.index ["workspace_id", "occurred_at"], name: "index_purchases_on_workspace_id_and_occurred_at", order: { occurred_at: :desc }
    t.index ["workspace_id"], name: "index_purchases_on_workspace_id"
  end

  create_table "recommendations", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "recommended_creator_name"
    t.text "recommended_creator_url"
    t.text "status", default: "active", null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id"], name: "index_recommendations_on_workspace_id"
  end

  create_table "segments", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.jsonb "rules", null: false
    t.integer "estimated_count"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["workspace_id"], name: "index_segments_on_workspace_id"
  end

  create_table "sequence_steps", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "sequence_id", null: false
    t.integer "position", null: false
    t.integer "delay_days", default: 0, null: false
    t.text "subject", null: false
    t.jsonb "document", null: false
    t.datetime "created_at", null: false
    t.index ["sequence_id", "position"], name: "index_sequence_steps_on_sequence_id_and_position", unique: true
    t.index ["sequence_id"], name: "index_sequence_steps_on_sequence_id"
  end

  create_table "sequences", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "status", default: "draft", null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id"], name: "index_sequences_on_workspace_id"
  end

  create_table "subscriber_tags", primary_key: ["subscriber_id", "tag_id"], force: :cascade do |t|
    t.uuid "subscriber_id", null: false
    t.uuid "tag_id", null: false
    t.datetime "created_at", null: false
    t.index ["subscriber_id"], name: "index_subscriber_tags_on_subscriber_id"
    t.index ["tag_id"], name: "index_subscriber_tags_on_tag_id"
  end

  create_table "subscribers", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.citext "email", null: false
    t.text "first_name"
    t.text "last_name"
    t.text "status", default: "active", null: false
    t.text "signup_source"
    t.jsonb "utm"
    t.jsonb "custom_fields", default: {}, null: false
    t.datetime "last_opened_at"
    t.datetime "last_clicked_at"
    t.datetime "discarded_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.datetime "confirmation_requested_at"
    t.datetime "confirmed_at"
    t.uuid "confirmation_submission_id"
    t.datetime "unsubscribed_at"
    t.datetime "bounced_at"
    t.datetime "complained_at"
    t.index ["confirmation_submission_id"], name: "index_subscribers_on_confirmation_submission_id"
    t.index ["custom_fields"], name: "index_subscribers_on_custom_fields", using: :gin
    t.index ["workspace_id", "bounced_at"], name: "index_subscribers_on_workspace_id_and_bounced_at", where: "(bounced_at IS NOT NULL)"
    t.index ["workspace_id", "created_at"], name: "index_subscribers_on_workspace_id_and_created_at"
    t.index ["workspace_id", "email"], name: "index_subscribers_on_workspace_id_and_email", unique: true
    t.index ["workspace_id", "unsubscribed_at"], name: "index_subscribers_on_workspace_id_and_unsubscribed_at", where: "(unsubscribed_at IS NOT NULL)"
    t.index ["workspace_id"], name: "index_subscribers_on_workspace_id"
  end

  create_table "tags", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "name", null: false
    t.text "color"
    t.datetime "created_at", null: false
    t.datetime "discarded_at"
    t.index ["workspace_id", "name"], name: "index_tags_on_workspace_id_and_name", unique: true
    t.index ["workspace_id"], name: "index_tags_on_workspace_id"
  end

  create_table "template_favorites", primary_key: ["workspace_id", "template_id"], force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "template_id", null: false
    t.datetime "created_at", null: false
    t.index ["template_id"], name: "index_template_favorites_on_template_id"
    t.index ["workspace_id"], name: "index_template_favorites_on_workspace_id"
  end

  create_table "templates", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id"
    t.text "type", null: false
    t.text "category"
    t.text "name", null: false
    t.text "thumbnail_url"
    t.jsonb "document", null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id"], name: "index_templates_on_workspace_id"
  end

  create_table "users", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.citext "email", null: false
    t.text "name"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.text "password_digest"
    t.index ["email"], name: "index_users_on_email", unique: true
  end

  create_table "webhook_endpoints", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.text "url", null: false
    t.text "secret", null: false
    t.text "events", null: false, array: true
    t.text "status", default: "active", null: false
    t.datetime "created_at", null: false
    t.index ["workspace_id"], name: "index_webhook_endpoints_on_workspace_id"
  end

  create_table "welcome_sequence_deliveries", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "welcome_sequence_monitor_id", null: false
    t.uuid "connection_id", null: false
    t.uuid "request_id", null: false
    t.string "kind", null: false
    t.string "status", null: false
    t.string "form_id", null: false
    t.string "sequence_id", null: false
    t.boolean "simulation_approved", default: false, null: false
    t.datetime "received_at", null: false
    t.datetime "queued_at", null: false
    t.datetime "processed_at"
    t.integer "event_count", default: 0, null: false
    t.integer "duplicate_count", default: 0, null: false
    t.integer "attempt_count", default: 0, null: false
    t.integer "queue_age_ms"
    t.integer "processing_ms"
    t.string "error_code"
    t.string "fixture_version", null: false
    t.jsonb "fixture_bodies", null: false
    t.string "fixture_sha256", null: false
    t.string "evidence_digest"
    t.jsonb "repair_outcome"
    t.uuid "parent_receipt_id"
    t.uuid "reviewed_by_user_id"
    t.datetime "reviewed_at"
    t.string "repair_fixture_id"
    t.jsonb "fixture_plan"
    t.jsonb "resolved_fixture_bodies"
    t.jsonb "lookup_trace"
    t.integer "review_duration_ms"
    t.index ["connection_id", "kind", "request_id"], name: "index_welcome_sequence_delivery_request", unique: true
    t.index ["parent_receipt_id", "repair_fixture_id"], name: "index_welcome_repairs_on_signup_and_fixture", unique: true
    t.index ["welcome_sequence_monitor_id", "connection_id", "received_at", "id"], name: "index_welcome_receipts_for_history"
    t.index ["welcome_sequence_monitor_id", "connection_id", "received_at"], name: "index_welcome_sequence_delivery_history"
    t.check_constraint "(fixture_plan IS NULL) = (repair_fixture_id IS NULL) AND (resolved_fixture_bodies IS NULL) = (lookup_trace IS NULL)", name: "welcome_lookup_replay_complete"
    t.check_constraint "kind::text = ANY (ARRAY['baseline'::character varying, 'sample_signup'::character varying, 'simulation'::character varying, 'repair'::character varying]::text[])", name: "welcome_sequence_delivery_kind"
    t.check_constraint "review_duration_ms >= 0 AND review_duration_ms <= 86400000", name: "welcome_review_duration_in_range"
    t.check_constraint "status::text = ANY (ARRAY['queued'::character varying, 'processed'::character varying, 'failed'::character varying]::text[])", name: "welcome_sequence_delivery_status"
  end

  create_table "welcome_sequence_delivery_attempts", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "welcome_sequence_delivery_id", null: false
    t.uuid "request_id"
    t.integer "number", null: false
    t.string "operation", null: false
    t.string "status", null: false
    t.datetime "queued_at", null: false
    t.datetime "last_dispatched_at"
    t.datetime "processed_at"
    t.string "error_code"
    t.integer "event_count", default: 0, null: false
    t.integer "duplicate_count", default: 0, null: false
    t.integer "queue_age_ms"
    t.integer "processing_ms"
    t.index ["queued_at"], name: "index_pending_welcome_sequence_attempts", where: "((status)::text = 'queued'::text)"
    t.index ["welcome_sequence_delivery_id", "number"], name: "idx_on_welcome_sequence_delivery_id_number_2fbc820533", unique: true
    t.index ["welcome_sequence_delivery_id", "request_id"], name: "idx_on_welcome_sequence_delivery_id_request_id_fb212cd103", unique: true
    t.check_constraint "operation::text = ANY (ARRAY['delivery'::character varying, 'replay'::character varying]::text[])", name: "welcome_sequence_attempt_operation"
    t.check_constraint "status::text = ANY (ARRAY['queued'::character varying, 'processed'::character varying, 'failed'::character varying]::text[])", name: "welcome_sequence_attempt_status"
  end

  create_table "welcome_sequence_monitors", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "connection_id", null: false
    t.string "status", null: false
    t.string "form_id"
    t.string "sequence_id"
    t.boolean "simulation_approved", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "workflow_key", default: "welcome-sequence-health", null: false
    t.index ["workspace_id", "workflow_key"], name: "index_fixture_monitors_on_workspace_and_workflow", unique: true
    t.check_constraint "(form_id IS NULL) = (sequence_id IS NULL)", name: "welcome_sequence_monitor_pair"
    t.check_constraint "status::text = ANY (ARRAY['connected'::character varying, 'paused'::character varying, 'expired'::character varying, 'disconnected'::character varying]::text[])", name: "welcome_sequence_monitor_status"
    t.check_constraint "workflow_key::text = ANY (ARRAY['welcome-sequence-health'::character varying, 'purchase-to-tag-health'::character varying]::text[])", name: "fixture_monitor_workflow_key"
  end

  create_table "workspace_memberships", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.uuid "workspace_id", null: false
    t.uuid "user_id", null: false
    t.text "role", null: false
    t.datetime "created_at", null: false
    t.index ["user_id"], name: "index_workspace_memberships_on_user_id"
    t.index ["workspace_id", "user_id"], name: "index_workspace_memberships_on_workspace_id_and_user_id", unique: true
    t.index ["workspace_id"], name: "index_workspace_memberships_on_workspace_id"
  end

  create_table "workspaces", id: :uuid, default: -> { "gen_random_uuid()" }, force: :cascade do |t|
    t.text "name", null: false
    t.text "handle"
    t.text "plan", default: "free", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "profile", default: {}, null: false
    t.index ["handle"], name: "index_workspaces_on_handle", unique: true
  end

  add_foreign_key "api_access_tokens", "users"
  add_foreign_key "automation_runs", "automations"
  add_foreign_key "automation_runs", "subscribers"
  add_foreign_key "automations", "workspaces"
  add_foreign_key "broadcast_recipients", "broadcast_send_batches", column: "send_batch_id"
  add_foreign_key "broadcast_recipients", "subscribers"
  add_foreign_key "broadcast_send_batches", "broadcasts"
  add_foreign_key "broadcast_send_batches", "workspaces"
  add_foreign_key "broadcasts", "workspaces"
  add_foreign_key "daily_rollups", "workspaces"
  add_foreign_key "event_projections", "workspaces"
  add_foreign_key "events", "subscribers"
  add_foreign_key "events", "workspaces"
  add_foreign_key "experiment_assignments", "experiment_variants"
  add_foreign_key "experiment_assignments", "experiments"
  add_foreign_key "experiment_variants", "experiments"
  add_foreign_key "form_submissions", "forms"
  add_foreign_key "form_submissions", "landing_pages"
  add_foreign_key "form_submissions", "subscribers"
  add_foreign_key "form_submissions", "workspaces"
  add_foreign_key "forms", "workspaces"
  add_foreign_key "growth_readouts", "experiments"
  add_foreign_key "idempotency_keys", "workspaces"
  add_foreign_key "integrations", "workspaces"
  add_foreign_key "landing_pages", "workspaces"
  add_foreign_key "magic_link_tokens", "users"
  add_foreign_key "media_assets", "workspaces"
  add_foreign_key "notifications", "users"
  add_foreign_key "notifications", "workspaces"
  add_foreign_key "products", "workspaces"
  add_foreign_key "purchases", "products"
  add_foreign_key "purchases", "subscribers"
  add_foreign_key "purchases", "workspaces"
  add_foreign_key "recommendations", "workspaces"
  add_foreign_key "segments", "workspaces"
  add_foreign_key "sequence_steps", "sequences"
  add_foreign_key "sequences", "workspaces"
  add_foreign_key "subscriber_tags", "subscribers"
  add_foreign_key "subscriber_tags", "tags"
  add_foreign_key "subscribers", "form_submissions", column: "confirmation_submission_id", on_delete: :nullify
  add_foreign_key "subscribers", "workspaces"
  add_foreign_key "tags", "workspaces"
  add_foreign_key "template_favorites", "templates"
  add_foreign_key "template_favorites", "workspaces"
  add_foreign_key "webhook_endpoints", "workspaces"
  add_foreign_key "welcome_sequence_deliveries", "welcome_sequence_deliveries", column: "parent_receipt_id", on_delete: :cascade
  add_foreign_key "welcome_sequence_deliveries", "welcome_sequence_monitors", on_delete: :cascade
  add_foreign_key "welcome_sequence_delivery_attempts", "welcome_sequence_deliveries", on_delete: :cascade
  add_foreign_key "welcome_sequence_monitors", "workspaces", on_delete: :cascade
  add_foreign_key "workspace_memberships", "users"
  add_foreign_key "workspace_memberships", "workspaces"
end
