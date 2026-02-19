-- Verificar publicación
SELECT 'Publicación:' as check_type, * FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime' 
  AND tablename IN ('snapshot_executions', 'snapshot_logs');

-- Verificar RLS habilitado
SELECT 'RLS:' as check_type, schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename IN ('snapshot_executions', 'snapshot_logs') 
  AND schemaname = 'public';

-- Verificar políticas
SELECT 'Políticas:' as check_type, schemaname, tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE tablename IN ('snapshot_executions', 'snapshot_logs') 
  AND schemaname = 'public';
