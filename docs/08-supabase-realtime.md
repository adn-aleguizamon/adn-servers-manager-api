# 08 - Supabase Realtime

## Propósito

Supabase Realtime permite que el frontend reciba actualizaciones instantáneas cuando el backend modifica el estado de una ejecución de snapshot. Esto elimina la necesidad de polling desde el frontend.

```
Backend (NestJS)                    Supabase                     Frontend (Next.js)
     │                                │                               │
     │ UPDATE snapshot_executions     │                               │
     │ SET status='CREATING_SNAPSHOT' │                               │
     │───────────────────────────────>│                               │
     │                                │  WebSocket event              │
     │                                │  (INSERT/UPDATE)              │
     │                                │──────────────────────────────>│
     │                                │                               │
     │                                │                    Re-render UI
     │                                │                    con nuevo estado
```

## Configuración en Supabase

### Configuración Inicial

#### 1. Variables de Entorno

Agrega las siguientes variables al archivo `.env`:

```env
# Supabase Realtime
SUPABASE_URL=https://[PROJECT-REF].supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_PROJECT_ID=[PROJECT-REF]
```

Obtén estas credenciales en: **Supabase Dashboard** → **Settings** → **API**

#### 2. Aplicar Migración

La migración `20260218180000_setup_supabase_realtime` configura automáticamente RLS y publicación:

```bash
npx prisma migrate deploy
```

#### 3. Habilitar Realtime en Dashboard

**IMPORTANTE**: Debes habilitar Realtime manualmente en el Dashboard:

1. Ve a **Supabase Dashboard** → **Database** → **Replication**
2. Habilita Realtime para `snapshot_executions`
3. Habilita Realtime para `snapshot_logs`

### Detalles de Configuración

#### 1. Publicación de tablas

La migración ejecuta automáticamente:

```sql
-- Agregar tablas a la publicación de Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_executions;
ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_logs;
```

#### 2. Row Level Security

Como no usamos la autenticación de Supabase, configuramos RLS para permitir lectura pública (el frontend solo lee, nunca escribe):

```sql
-- snapshot_executions: lectura pública para Realtime
ALTER TABLE snapshot_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous read for realtime"
  ON snapshot_executions
  FOR SELECT
  USING (true);

-- snapshot_logs: lectura pública para Realtime
ALTER TABLE snapshot_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous read for realtime"
  ON snapshot_logs
  FOR SELECT
  USING (true);

-- Las demás tablas no necesitan RLS (acceso solo desde backend via Prisma)
```

#### 3. Verificar Configuración

Ejecuta en el **SQL Editor** de Supabase:

```sql
-- Verificar publicación
SELECT * FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND tablename IN ('snapshot_executions', 'snapshot_logs');

-- Verificar RLS
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE tablename IN ('snapshot_executions', 'snapshot_logs')
  AND schemaname = 'public';

-- Verificar políticas
SELECT schemaname, tablename, policyname, permissive, roles, cmd
FROM pg_policies
WHERE tablename IN ('snapshot_executions', 'snapshot_logs')
  AND schemaname = 'public';
```

> **Nota**: Para más detalles sobre la configuración, consulta `prisma/README-REALTIME.md`

## Implementación en el Frontend

### Cliente Supabase (solo Realtime)

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

// Solo se usa para Realtime, NO para queries directos
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  },
);
```

### Hook de Realtime para Ejecuciones

```typescript
// hooks/use-snapshot-realtime.ts
'use client';

import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';

type SnapshotExecution = {
  id: string;
  config_id: string;
  netcup_server_id: number;
  snapshot_name: string | null;
  status: string;
  progress: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
};

export function useSnapshotRealtime() {
  const queryClient = useQueryClient();

  const handleChange = useCallback(
    (payload: RealtimePostgresChangesPayload<SnapshotExecution>) => {
      const { eventType, new: newRecord } = payload;

      switch (eventType) {
        case 'INSERT':
          // Nueva ejecución iniciada
          queryClient.invalidateQueries({ queryKey: ['snapshot-executions'] });
          queryClient.invalidateQueries({ queryKey: ['active-executions'] });
          break;

        case 'UPDATE':
          // Actualización de estado/progreso
          queryClient.invalidateQueries({ queryKey: ['snapshot-executions'] });
          queryClient.invalidateQueries({ queryKey: ['active-executions'] });
          
          // Si la ejecución tiene un ID específico, invalidar su detalle
          if (newRecord?.id) {
            queryClient.invalidateQueries({
              queryKey: ['snapshot-execution', newRecord.id],
            });
          }
          break;
      }
    },
    [queryClient],
  );

  useEffect(() => {
    const channel = supabase
      .channel('snapshot-executions-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'snapshot_executions',
        },
        handleChange,
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('[Realtime] Conectado a snapshot_executions');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [handleChange]);
}
```

### Hook de Realtime para Logs (Detalle de Ejecución)

```typescript
// hooks/use-snapshot-logs-realtime.ts
'use client';

import { useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useSnapshotLogsRealtime(executionId: string) {
  const queryClient = useQueryClient();

  const handleNewLog = useCallback(() => {
    // Invalidar la query de logs para esta ejecución
    queryClient.invalidateQueries({
      queryKey: ['snapshot-execution', executionId],
    });
  }, [queryClient, executionId]);

  useEffect(() => {
    if (!executionId) return;

    const channel = supabase
      .channel(`snapshot-logs-${executionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'snapshot_logs',
          filter: `execution_id=eq.${executionId}`,
        },
        handleNewLog,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [executionId, handleNewLog]);
}
```

### Uso en Componentes

```typescript
// components/snapshots/snapshot-dashboard.tsx
'use client';

import { useSnapshotRealtime } from '@/hooks/use-snapshot-realtime';
import { useQuery } from '@tanstack/react-query';
import { snapshotExecutionService } from '@/services/snapshot-execution.service';

export function SnapshotDashboard() {
  // Suscribirse a cambios en tiempo real
  useSnapshotRealtime();

  // React Query se invalida automáticamente cuando llega un evento Realtime
  const { data: activeExecutions } = useQuery({
    queryKey: ['active-executions'],
    queryFn: () => snapshotExecutionService.getActive(),
    refetchInterval: false, // No necesitamos polling, Realtime lo maneja
  });

  const { data: executionHistory } = useQuery({
    queryKey: ['snapshot-executions'],
    queryFn: () => snapshotExecutionService.list(),
  });

  return (
    <div>
      <RealtimeIndicator />
      
      {activeExecutions?.length > 0 && (
        <ActiveExecutionsSection executions={activeExecutions} />
      )}
      
      <ExecutionHistoryTable executions={executionHistory} />
    </div>
  );
}
```

```typescript
// components/snapshots/execution-detail.tsx
'use client';

import { useSnapshotLogsRealtime } from '@/hooks/use-snapshot-logs-realtime';

export function ExecutionDetail({ executionId }: { executionId: string }) {
  // Suscribirse a nuevos logs en tiempo real
  useSnapshotLogsRealtime(executionId);

  const { data: execution } = useQuery({
    queryKey: ['snapshot-execution', executionId],
    queryFn: () => snapshotExecutionService.getById(executionId),
  });

  return (
    <div>
      <ExecutionHeader execution={execution} />
      <ProgressBar progress={execution?.progress} status={execution?.status} />
      <LogViewer logs={execution?.logs} />
    </div>
  );
}
```

### Indicador de Conexión Realtime

```typescript
// components/common/realtime-indicator.tsx
'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function RealtimeIndicator() {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const channel = supabase.channel('connection-check');
    
    channel.subscribe((status) => {
      setIsConnected(status === 'SUBSCRIBED');
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <Badge variant={isConnected ? 'default' : 'destructive'} className="gap-1">
      {isConnected ? (
        <>
          <Wifi className="h-3 w-3" />
          <span>En vivo</span>
        </>
      ) : (
        <>
          <WifiOff className="h-3 w-3" />
          <span>Desconectado</span>
        </>
      )}
    </Badge>
  );
}
```

## Variables de Entorno

### Frontend (.env)

```env
# Supabase (solo para Realtime)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

> **Importante**: Solo se usa el `anon_key` en el frontend. El `service_role_key` nunca se expone al cliente.

### Backend (.env)

```env
# Supabase (conexión directa via Prisma)
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres
```

## Flujo de Datos Completo

```
1. Scheduler dispara ejecución
   │
2. Backend: INSERT snapshot_executions (status=PENDING)
   │ → Supabase Realtime emite evento INSERT
   │ → Frontend: React Query invalida ['active-executions']
   │ → UI: Aparece nueva card "En curso"
   │
3. Backend: UPDATE snapshot_executions (status=SHUTTING_DOWN, progress=15)
   │ → Supabase Realtime emite evento UPDATE
   │ → Frontend: React Query invalida queries
   │ → UI: Card actualiza estado y barra de progreso
   │
4. Backend: INSERT snapshot_logs (message="Servidor apagado")
   │ → Supabase Realtime emite evento INSERT (filtrado por execution_id)
   │ → Frontend: Si el usuario está viendo el detalle, se agrega el log
   │
5. ... (más pasos con UPDATE de status y progress) ...
   │
6. Backend: UPDATE snapshot_executions (status=COMPLETED, progress=100)
   │ → Supabase Realtime emite evento UPDATE
   │ → Frontend: Card se mueve de "En curso" a "Historial"
   │ → UI: Badge verde "COMPLETED"
```

## Consideraciones de Performance

1. **Filtros en suscripciones**: Usar `filter` para logs específicos de una ejecución, no recibir todos los logs
2. **Invalidación selectiva**: Invalidar solo las queries afectadas, no todas
3. **Debounce**: Si llegan muchos eventos rápido (ej: progreso), React Query ya maneja esto con su cache
4. **Cleanup**: Siempre remover canales al desmontar componentes
5. **Reconexión**: Supabase Realtime reconecta automáticamente si se pierde la conexión

## Limitaciones

- Supabase Realtime tiene un límite de **100 conexiones simultáneas** en el plan gratuito
- Los eventos no se garantizan en orden estricto (pero para nuestro caso es aceptable)
- Si el frontend se desconecta y reconecta, puede perder eventos intermedios (React Query refetch lo compensa)
