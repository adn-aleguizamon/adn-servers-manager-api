# Configuración de Supabase Realtime

Este documento describe cómo configurar Supabase Realtime para que el frontend reciba actualizaciones en tiempo real de las ejecuciones de snapshots.

## Requisitos Previos

- Proyecto de Supabase creado
- Base de datos con las tablas `snapshot_executions` y `snapshot_logs`
- Migraciones aplicadas

## Pasos de Configuración

### 1. Variables de Entorno

Asegúrate de tener las siguientes variables en tu archivo `.env`:

```env
# Supabase Realtime
SUPABASE_URL=https://[PROJECT-REF].supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_PROJECT_ID=[PROJECT-REF]
```

Puedes obtener estas credenciales en:
- **Supabase Dashboard** → **Settings** → **API**

### 2. Aplicar Migración de Realtime

La migración `20260218180000_setup_supabase_realtime` configura automáticamente:
- Publicación de tablas en `supabase_realtime`
- Row Level Security (RLS) para lectura pública
- Políticas de acceso para el `anon_key`

Para aplicar la migración:

```bash
npx prisma migrate deploy
```

### 3. Habilitar Realtime en Supabase Dashboard

**IMPORTANTE**: Debes habilitar Realtime manualmente en el Dashboard de Supabase:

1. Ve a **Database** → **Replication**
2. Busca la tabla `snapshot_executions`
3. Haz clic en el toggle para habilitar Realtime
4. Repite para la tabla `snapshot_logs`

### 4. Verificar Configuración

Ejecuta el siguiente SQL en el **SQL Editor** de Supabase para verificar:

```sql
-- Verificar que las tablas están en la publicación
SELECT * FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND tablename IN ('snapshot_executions', 'snapshot_logs');

-- Verificar RLS habilitado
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

Deberías ver:
- 2 filas en `pg_publication_tables` (ambas tablas)
- `rowsecurity = true` para ambas tablas
- 2 políticas "Allow anonymous read for realtime"

## Arquitectura de Realtime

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

## Seguridad

### Tablas con RLS Habilitado (Realtime)

- `snapshot_executions`: Solo lectura pública (SELECT)
- `snapshot_logs`: Solo lectura pública (SELECT)

El frontend usa `SUPABASE_ANON_KEY` para suscribirse a cambios, pero **NO puede modificar datos**.

### Tablas sin RLS (Solo Backend)

- `snapshot_configs`: Solo accesible desde backend con `service_role_key`
- `audit_logs`: Solo accesible desde backend con `service_role_key`
- `netcup_oauth_tokens`: Solo accesible desde backend con `service_role_key`

## Uso en el Frontend

El frontend debe usar el cliente de Supabase **únicamente para Realtime**, no para queries directos:

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js';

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

Para más detalles sobre la implementación en el frontend, consulta `docs/08-supabase-realtime.md`.

## Troubleshooting

### No recibo eventos en el frontend

1. Verifica que Realtime esté habilitado en el Dashboard
2. Verifica que las tablas estén en la publicación (query de verificación)
3. Verifica que RLS esté habilitado con las políticas correctas
4. Revisa la consola del navegador para errores de WebSocket

### Error: "permission denied for table"

- Verifica que las políticas RLS estén creadas correctamente
- Asegúrate de usar `SUPABASE_ANON_KEY` en el frontend, no el `service_role_key`

### Error: "relation does not exist in publication"

- Ejecuta la migración nuevamente: `npx prisma migrate deploy`
- Verifica manualmente en SQL Editor:
  ```sql
  ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_executions;
  ALTER PUBLICATION supabase_realtime ADD TABLE snapshot_logs;
  ```

## Referencias

- [Documentación oficial de Supabase Realtime](https://supabase.com/docs/guides/realtime)
- `docs/08-supabase-realtime.md` - Implementación completa
- `docs/02-base-de-datos.md` - Schema y políticas RLS
