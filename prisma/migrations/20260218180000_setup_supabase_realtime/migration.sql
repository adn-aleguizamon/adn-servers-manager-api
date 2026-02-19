-- Setup Supabase Realtime for snapshot_executions and snapshot_logs tables
-- Issue #25: Configurar Supabase Realtime (publicación, RLS)
-- This migration configures Row Level Security for Realtime functionality

-- Add tables to the supabase_realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_executions;
ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_logs;

-- Enable RLS for snapshot_executions table
ALTER TABLE snapshot_executions ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anonymous read access for realtime (frontend uses anon_key)
CREATE POLICY "Allow anonymous read for realtime"
  ON snapshot_executions
  FOR SELECT
  USING (true);

-- Enable RLS for snapshot_logs table
ALTER TABLE snapshot_logs ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anonymous read access for realtime (frontend uses anon_key)
CREATE POLICY "Allow anonymous read for realtime"
  ON snapshot_logs
  FOR SELECT
  USING (true);

-- Note: Realtime must also be enabled in Supabase Dashboard
-- Go to: Database → Replication → Enable Realtime for both tables
