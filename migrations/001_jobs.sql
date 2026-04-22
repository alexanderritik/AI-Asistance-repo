CREATE TABLE IF NOT EXISTS jobs (
  id         SERIAL PRIMARY KEY,
  name       TEXT        NOT NULL,
  payload    JSONB       NOT NULL DEFAULT '{}',
  status     TEXT        NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS jobs_status_created ON jobs (status, created_at);
