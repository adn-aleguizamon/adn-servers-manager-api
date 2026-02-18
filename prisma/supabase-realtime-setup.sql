-- Supabase Realtime Configuration for Snapshot Management
-- Issue #25: Configurar Supabase Realtime (publicación, RLS)
-- Date: 2026-02-18

-- =============================================================================
-- 1. ENABLE REALTIME FOR TABLES
-- =============================================================================
-- These tables need to be enabled in Supabase Dashboard → Database → Replication
-- This SQL is for reference/documentation only.
-- Manual steps required in Supabase Dashboard:
-- 1. Go to Database → Replication
-- 2. Enable Realtime for 'snapshot_executions'
-- 3. Enable Realtime for 'snapshot_logs'

-- =============================================================================
-- 2. ADD TABLES TO REALTIME PUBLICATION
-- =============================================================================

-- Add tables to the supabase_realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_executions;
ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_logs;

-- =============================================================================
-- 3. CONFIGURE ROW LEVEL SECURITY (RLS)
-- =============================================================================
-- Enable RLS for tables that will be accessed from frontend via Realtime
-- The frontend uses anon_key and should only have SELECT permissions

-- Enable RLS for snapshot_executions
ALTER TABLE snapshot_executions ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anonymous read access for realtime
CREATE POLICY "Allow anonymous read for realtime"
  ON snapshot_executions
  FOR SELECT
  USING (true);

-- Enable RLS for snapshot_logs
ALTER TABLE snapshot_logs ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anonymous read access for realtime
CREATE POLICY "Allow anonymous read for realtime"
  ON snapshot_logs
  FOR SELECT
  USING (true);

-- =============================================================================
-- 4. VERIFY CONFIGURATION
-- =============================================================================

-- Check if tables are in the publication
SELECT * FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND tablename IN ('snapshot_executions', 'snapshot_logs');

-- Check RLS status and policies
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE tablename IN ('snapshot_executions', 'snapshot_logs')
  AND schemaname = 'public';

-- Check policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename IN ('snapshot_executions', 'snapshot_logs')
  AND schemaname = 'public';

-- =============================================================================
-- NOTES
-- =============================================================================
-- - Other tables (snapshot_configs, audit_logs, netcup_oauth_tokens) keep RLS disabled
--   as they are only accessed from backend via service_role_key
-- - Frontend uses anon_key only for Realtime subscriptions
-- - Backend uses service_role_key for all database operations via Prisma
-- - This configuration allows frontend to receive real-time updates without
--   compromising security (frontend can only SELECT, not INSERT/UPDATE/DELETE)
