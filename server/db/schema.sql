-- Supabase PostgreSQL Schema for Multi-Admin Auth & Audit Trail
-- Run automatically via server/db/index.js when DATABASE_URL is configured,
-- OR paste directly into Supabase Dashboard -> SQL Editor if using SUPABASE_URL + SERVICE_ROLE_KEY.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'ADMIN', -- 'SUPER_ADMIN' | 'ADMIN'
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE SET NULL,
  username VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,               -- 'KILL_DELTA', 'POINTS_DELTA', 'FORCE_DEAD', 'RESTORE_TEAM', 'CLEAR_OVERRIDES', 'RESET_MATCH', etc.
  target_team VARCHAR(32),
  payload JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON admin_audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS tournament_states (
  state_key VARCHAR(64) PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lock down Supabase Data API (anon/authenticated) access; backend connects with postgres / service_role
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_states ENABLE ROW LEVEL SECURITY;
