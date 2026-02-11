# 02 - Base de Datos

## Principio Fundamental

> **No duplicar datos de Netcup.** Solo almacenamos lo que Netcup no provee: configuración de automatización, logs de ejecución y auditoría. Toda información de servidores y snapshots se obtiene directamente de la API de Netcup.

## Conexión a Supabase

El backend NestJS se conecta directamente a la base de datos PostgreSQL de Supabase usando Prisma ORM. El frontend usa el cliente de Supabase **únicamente** para Realtime (WebSockets), no para queries directos.

```
Backend (NestJS) ──Prisma──> PostgreSQL (Supabase)
Frontend (Next.js) ──WebSocket──> Supabase Realtime
```

## Schema Prisma

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

// ========================================
// Configuración de Snapshot Automático
// ========================================
// Cada registro representa un servidor de Netcup
// configurado para recibir snapshots automáticos.
model SnapshotConfig {
  id                String    @id @default(uuid()) @db.Uuid
  netcupServerId    Int       @unique @map("netcup_server_id")
  netcupServerName  String    @map("netcup_server_name") @db.VarChar(255)
  
  // Programación
  schedule          String    @db.VarChar(100)  // Cron expression, ej: "0 2 * * *"
  timezone          String    @default("America/Caracas") @db.VarChar(50)
  
  // Configuración del snapshot
  diskName          String    @default("vda") @map("disk_name") @db.VarChar(50)
  onlineSnapshot    Boolean   @default(false) @map("online_snapshot")
  shutdownBefore    Boolean   @default(true) @map("shutdown_before")
  startupAfter      Boolean   @default(true) @map("startup_after")
  
  // Retención
  retentionDays     Int       @default(30) @map("retention_days")
  maxSnapshots      Int       @default(10) @map("max_snapshots")
  
  // Estado
  enabled           Boolean   @default(true)
  
  // Descripción opcional
  description       String?   @db.Text
  
  // Auditoría
  createdBy         String    @map("created_by") @db.VarChar(255)  // email del usuario SSO
  updatedBy         String?   @map("updated_by") @db.VarChar(255)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt         DateTime  @updatedAt @map("updated_at") @db.Timestamptz(6)
  
  // Relaciones
  executions        SnapshotExecution[]

  @@map("snapshot_configs")
  @@index([netcupServerId], map: "idx_snapshot_configs_server")
  @@index([enabled], map: "idx_snapshot_configs_enabled")
  @@index([schedule], map: "idx_snapshot_configs_schedule")
}

// ========================================
// Ejecución de Snapshot
// ========================================
// Cada registro representa una ejecución (intento)
// de crear un snapshot automático.
// Esta tabla es la que el frontend escucha via Realtime.
model SnapshotExecution {
  id                String    @id @default(uuid()) @db.Uuid
  configId          String    @map("config_id") @db.Uuid
  netcupServerId    Int       @map("netcup_server_id")
  
  // Identificadores del snapshot en Netcup
  snapshotName      String?   @map("snapshot_name") @db.VarChar(255)
  netcupTaskUuid    String?   @map("netcup_task_uuid") @db.VarChar(255)
  
  // Estado de la ejecución
  status            String    @default("PENDING") @db.VarChar(50)
  // Valores: PENDING, VALIDATING, SHUTTING_DOWN, CREATING_SNAPSHOT, 
  //          WAITING_TASK, STARTING_UP, CLEANING_UP, COMPLETED, FAILED, CANCELLED
  
  // Progreso (0-100)
  progress          Int       @default(0)
  
  // Resultado
  errorMessage      String?   @map("error_message") @db.Text
  snapshotSize      BigInt?   @map("snapshot_size")  // bytes
  
  // Flags de lo que ocurrió
  serverWasShutdown Boolean   @default(false) @map("server_was_shutdown")
  serverWasStarted  Boolean   @default(false) @map("server_was_started")
  snapshotsCleaned  Int       @default(0) @map("snapshots_cleaned")
  
  // Timestamps del proceso
  startedAt         DateTime  @default(now()) @map("started_at") @db.Timestamptz(6)
  completedAt       DateTime? @map("completed_at") @db.Timestamptz(6)
  
  // Trigger (manual o automático)
  triggeredBy       String    @default("scheduler") @map("triggered_by") @db.VarChar(50)
  // Valores: "scheduler", "manual" (futuro)
  
  // Relaciones
  config            SnapshotConfig @relation(fields: [configId], references: [id], onDelete: Cascade)
  logs              SnapshotLog[]

  @@map("snapshot_executions")
  @@index([configId], map: "idx_executions_config")
  @@index([netcupServerId], map: "idx_executions_server")
  @@index([status], map: "idx_executions_status")
  @@index([startedAt(sort: Desc)], map: "idx_executions_started")
  @@index([configId, startedAt(sort: Desc)], map: "idx_executions_config_started")
}

// ========================================
// Log de Snapshot
// ========================================
// Registro detallado paso a paso de cada ejecución.
// Permite reconstruir exactamente qué pasó en cada intento.
model SnapshotLog {
  id              String    @id @default(uuid()) @db.Uuid
  executionId     String    @map("execution_id") @db.Uuid
  
  // Nivel del log
  level           String    @default("info") @db.VarChar(20)
  // Valores: "info", "warn", "error", "debug"
  
  // Mensaje
  message         String    @db.Text
  
  // Metadata adicional (JSON libre)
  metadata        Json?     @db.JsonB
  
  // Timestamp
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  
  // Relaciones
  execution       SnapshotExecution @relation(fields: [executionId], references: [id], onDelete: Cascade)

  @@map("snapshot_logs")
  @@index([executionId], map: "idx_logs_execution")
  @@index([executionId, createdAt], map: "idx_logs_execution_time")
  @@index([level], map: "idx_logs_level")
}

// ========================================
// Log de Auditoría
// ========================================
// Registra todas las acciones del usuario y del sistema.
model AuditLog {
  id              String    @id @default(uuid()) @db.Uuid
  
  // Quién realizó la acción
  userEmail       String?   @map("user_email") @db.VarChar(255)
  userId          String?   @map("user_id") @db.VarChar(255)  // ID del usuario en SSO
  
  // Qué acción se realizó
  action          String    @db.VarChar(100)
  // Ejemplos: "config.created", "config.updated", "config.deleted",
  //           "config.enabled", "config.disabled",
  //           "execution.started", "execution.completed", "execution.failed",
  //           "netcup.auth.connected", "netcup.auth.revoked"
  
  // Sobre qué entidad
  entityType      String?   @map("entity_type") @db.VarChar(100)
  // Valores: "snapshot_config", "snapshot_execution", "netcup_auth"
  entityId        String?   @map("entity_id") @db.VarChar(255)
  
  // Detalle de los cambios (antes/después para updates)
  changes         Json      @default("{}") @db.JsonB
  
  // Contexto de la petición
  ipAddress       String?   @map("ip_address") @db.VarChar(45)
  userAgent       String?   @map("user_agent") @db.Text
  
  // Timestamp
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)

  @@map("audit_logs")
  @@index([userEmail, createdAt(sort: Desc)], map: "idx_audit_user")
  @@index([action], map: "idx_audit_action")
  @@index([entityType, entityId], map: "idx_audit_entity")
  @@index([createdAt(sort: Desc)], map: "idx_audit_created")
}

// ========================================
// Credenciales OAuth de Netcup
// ========================================
// Almacena los tokens OAuth para conectarse a la API de Netcup.
// Solo debe haber un registro activo a la vez (singleton).
model NetcupOAuthToken {
  id              String    @id @default(uuid()) @db.Uuid
  
  accessToken     String    @map("access_token") @db.Text
  refreshToken    String    @map("refresh_token") @db.Text
  tokenType       String    @default("Bearer") @map("token_type") @db.VarChar(50)
  expiresAt       DateTime  @map("expires_at") @db.Timestamptz(6)
  scope           String?   @db.Text
  
  // Estado
  isActive        Boolean   @default(true) @map("is_active")
  
  // Auditoría
  createdBy       String    @map("created_by") @db.VarChar(255)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt       DateTime  @updatedAt @map("updated_at") @db.Timestamptz(6)

  @@map("netcup_oauth_tokens")
  @@index([isActive], map: "idx_netcup_tokens_active")
}
```

## Diagrama de Relaciones

```
┌──────────────────┐       ┌──────────────────────┐
│  SnapshotConfig  │──1:N──│  SnapshotExecution    │
│                  │       │                      │
│  - netcupServerId│       │  - configId          │
│  - schedule      │       │  - status            │
│  - diskName      │       │  - progress          │
│  - enabled       │       │  - snapshotName      │
│  - ...           │       │  - netcupTaskUuid    │
└──────────────────┘       └──────────┬───────────┘
                                      │
                                      │ 1:N
                                      ▼
                           ┌──────────────────────┐
                           │    SnapshotLog        │
                           │                      │
                           │  - executionId       │
                           │  - level             │
                           │  - message           │
                           │  - metadata          │
                           └──────────────────────┘

┌──────────────────┐       ┌──────────────────────┐
│    AuditLog      │       │  NetcupOAuthToken    │
│  (independiente) │       │  (singleton)         │
└──────────────────┘       └──────────────────────┘
```

## Notas sobre Supabase Realtime

Para que el frontend reciba actualizaciones en tiempo real, se debe habilitar **Realtime** en Supabase para la tabla `snapshot_executions`. Cuando el backend actualiza el `status` o `progress` de una ejecución, Supabase emite un evento por WebSocket que el frontend captura.

### Configuración en Supabase Dashboard

1. Ir a **Database → Replication**
2. Habilitar Realtime para la tabla `snapshot_executions`
3. Opcionalmente habilitar para `snapshot_logs` si se quiere ver logs en vivo

### Políticas RLS (Row Level Security)

Como no usamos la autenticación de Supabase, las políticas RLS deben configurarse para permitir acceso desde el service role key:

```sql
-- Deshabilitar RLS para las tablas (el backend maneja la seguridad)
ALTER TABLE snapshot_configs DISABLE ROW LEVEL SECURITY;
ALTER TABLE snapshot_executions DISABLE ROW LEVEL SECURITY;
ALTER TABLE snapshot_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE netcup_oauth_tokens DISABLE ROW LEVEL SECURITY;

-- Para Realtime desde el frontend, crear política de solo lectura
-- usando el anon key (solo para snapshot_executions y snapshot_logs)
ALTER TABLE snapshot_executions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read access for realtime" ON snapshot_executions
  FOR SELECT USING (true);

ALTER TABLE snapshot_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read access for realtime" ON snapshot_logs
  FOR SELECT USING (true);
```

## Datos que NO almacenamos

| Dato | Fuente | Por qué no lo guardamos |
|------|--------|------------------------|
| Lista de servidores | Netcup API `GET /servers` | Cambia dinámicamente |
| Info del servidor (CPU, RAM, IP) | Netcup API `GET /servers/:id` | Datos en vivo |
| Lista de snapshots existentes | Netcup API `GET /servers/:id/snapshots` | Netcup es la fuente de verdad |
| Estado del servidor | Netcup API `GET /servers/:id` | Cambia en tiempo real |
| Tareas de Netcup | Netcup API `GET /tasks/:uuid` | Temporales |
| Datos de usuarios | SSO ADN API | El SSO es la fuente de verdad |

## Datos que SÍ almacenamos

| Dato | Tabla | Por qué lo guardamos |
|------|-------|---------------------|
| Config de automatización | `snapshot_configs` | Netcup no tiene esta funcionalidad |
| Historial de ejecuciones | `snapshot_executions` | Registro de qué pasó en cada intento |
| Logs detallados del proceso | `snapshot_logs` | Trazabilidad paso a paso |
| Auditoría de acciones | `audit_logs` | Compliance y debugging |
| Token OAuth de Netcup | `netcup_oauth_tokens` | Necesario para autenticarse con la API |

## Migración Inicial

```bash
# Generar migración
npx prisma migrate dev --name init

# Aplicar en producción
npx prisma migrate deploy

# Generar cliente
npx prisma generate
```

## Índices y Performance

- Todas las tablas tienen índices en las columnas más consultadas
- `snapshot_executions` tiene índice compuesto `(configId, startedAt DESC)` para consultas de historial por servidor
- `audit_logs` tiene índice en `createdAt DESC` para consultas cronológicas
- `snapshot_logs` tiene índice compuesto `(executionId, createdAt)` para logs de una ejecución específica
