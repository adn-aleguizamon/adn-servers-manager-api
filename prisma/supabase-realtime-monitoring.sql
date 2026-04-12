-- ========================================
-- Supabase Realtime Setup for Monitoring Tables
-- ========================================
-- Este script configura Supabase Realtime para las tablas de monitoreo
-- Issue: API-013-implementar-supabase-realtime
-- Fecha: 2026-04-12
-- ========================================

-- ========================================
-- 1. Habilitar Realtime en las tablas
-- ========================================

-- Agregar tablas a la publicación de realtime
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_cycles;
ALTER PUBLICATION supabase_realtime ADD TABLE backup_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE health_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE alerts;

-- ========================================
-- 2. Habilitar Row Level Security (RLS)
-- ========================================

-- Inventory Cycles
ALTER TABLE inventory_cycles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read inventory_cycles"
ON inventory_cycles FOR SELECT
TO authenticated
USING (true);

-- Backup Logs
ALTER TABLE backup_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read backup_logs"
ON backup_logs FOR SELECT
TO authenticated
USING (true);

-- Health Logs
ALTER TABLE health_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read health_logs"
ON health_logs FOR SELECT
TO authenticated
USING (true);

-- Alerts
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read alerts"
ON alerts FOR SELECT
TO authenticated
USING (true);

-- ========================================
-- 3. Verificación
-- ========================================

-- Verificar que las tablas están en la publicación
SELECT schemaname, tablename 
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime'
AND tablename IN ('inventory_cycles', 'backup_logs', 'health_logs', 'alerts');

-- Verificar que RLS está habilitado
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('inventory_cycles', 'backup_logs', 'health_logs', 'alerts');

-- Verificar policies
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE tablename IN ('inventory_cycles', 'backup_logs', 'health_logs', 'alerts');
