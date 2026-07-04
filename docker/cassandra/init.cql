-- Dev keyspace + table used by the Rails API sample.
-- This is intentionally simple for local development.

CREATE KEYSPACE IF NOT EXISTS app
  WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};

CREATE TABLE IF NOT EXISTS app.events_by_day (
  day date,
  user_id uuid,
  ts timestamp,
  event_id uuid,
  event_type text,
  payload text,
  PRIMARY KEY ((day, user_id), ts, event_id)
) WITH CLUSTERING ORDER BY (ts DESC);

-- Versioned event envelope used by the measurement reliability kernel.
CREATE TABLE IF NOT EXISTS app.event_envelopes_by_id (
  workspace_id uuid,
  event_id uuid,
  fingerprint text,
  PRIMARY KEY ((workspace_id), event_id)
);

CREATE TABLE IF NOT EXISTS app.events_v2_by_day (
  day date,
  workspace_id uuid,
  occurred_at timestamp,
  event_id uuid,
  event_name text,
  schema_version int,
  source text,
  actor_type text,
  actor_id uuid,
  subject_type text,
  subject_id uuid,
  subscriber_id uuid,
  content_type text,
  content_id uuid,
  experiment_id uuid,
  variant_id uuid,
  properties text,
  PRIMARY KEY ((day, workspace_id), occurred_at, event_id)
) WITH CLUSTERING ORDER BY (occurred_at DESC);
