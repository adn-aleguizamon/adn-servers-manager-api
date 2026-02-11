# 01 - Arquitectura del Sistema

## Visión General

El sistema sigue una arquitectura de **3 capas** (Frontend → Backend → Base de datos) con integraciones externas hacia la API de Netcup y el SSO de ADN.

```
┌─────────────────────────────────────────────────────────────────┐
│                        USUARIO (Browser)                        │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    FRONTEND (Next.js 15)                        │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────────────────┐ │
│  │ Auth SSO │  │  Snapshots   │  │  Supabase Realtime Client │ │
│  │  (OAuth) │  │   Dashboard  │  │     (WebSocket)           │ │
│  └──────────┘  └──────────────┘  └───────────────────────────┘ │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTP REST
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (NestJS)                              │
│  ┌──────────┐  ┌──────────────┐  ┌──────────┐  ┌────────────┐ │
│  │Auth Guard│  │  Snapshot    │  │ Scheduler │  │  Netcup    │ │
│  │(JWT SSO) │  │  Config Svc  │  │  (Cron)   │  │  API Svc   │ │
│  └──────────┘  └──────────────┘  └──────────┘  └────────────┘ │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────────────┐ │
│  │ Audit    │  │  Snapshot    │  │  Snapshot Execution Svc  │ │
│  │ Log Svc  │  │  Monitor Svc │  │  (Orchestrator)          │ │
│  └──────────┘  └──────────────┘  └──────────────────────────┘ │
└──────────────────────────────┬──────────────────────────────────┘
                               │ Prisma ORM
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│              SUPABASE (PostgreSQL + Realtime)                   │
│  ┌──────────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │ snapshot_configs  │  │ snapshot_logs│  │   audit_logs     │ │
│  └──────────────────┘  └──────────────┘  └──────────────────┘ │
│  ┌──────────────────┐  ┌──────────────────────────────────────┐│
│  │snapshot_executions│  │       Realtime (WebSocket)          ││
│  └──────────────────┘  └──────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘

Integraciones externas:
  ┌──────────────────┐        ┌──────────────────────────┐
  │   Netcup API     │        │   ADN SSO API            │
  │  (SCP REST API)  │        │  (OAuth2 + JWT)          │
  └──────────────────┘        └──────────────────────────┘
```

## Componentes del Backend (NestJS)

### Módulos

```
src/
├── app.module.ts                    # Módulo raíz
├── main.ts                          # Bootstrap
├── config/
│   ├── app.config.ts                # Configuración general
│   ├── database.config.ts           # Configuración Supabase/PostgreSQL
│   ├── netcup.config.ts             # Configuración API Netcup
│   └── sso.config.ts                # Configuración SSO ADN
├── common/
│   ├── decorators/
│   │   └── current-user.decorator.ts
│   ├── guards/
│   │   └── sso-auth.guard.ts        # Guard que valida JWT del SSO
│   ├── interceptors/
│   │   └── audit-log.interceptor.ts # Interceptor para logging automático
│   ├── filters/
│   │   └── http-exception.filter.ts
│   └── dto/
│       └── pagination.dto.ts
├── database/
│   ├── prisma.module.ts
│   └── prisma.service.ts
├── modules/
│   ├── auth/                        # Módulo de autenticación SSO
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts       # Callback OAuth, validate token
│   │   ├── auth.service.ts          # Lógica de validación SSO
│   │   ├── sso-jwt.strategy.ts      # Passport strategy para JWT del SSO
│   │   └── dto/
│   ├── netcup/                      # Módulo proxy a Netcup API
│   │   ├── netcup.module.ts
│   │   ├── netcup-api.service.ts    # Cliente HTTP para Netcup API
│   │   ├── netcup-auth.service.ts   # OAuth Device Flow con Netcup
│   │   ├── netcup-servers.service.ts
│   │   └── netcup-snapshots.service.ts
│   ├── snapshot-config/             # Configuración de automatización
│   │   ├── snapshot-config.module.ts
│   │   ├── snapshot-config.controller.ts
│   │   ├── snapshot-config.service.ts
│   │   └── dto/
│   │       ├── create-snapshot-config.dto.ts
│   │       └── update-snapshot-config.dto.ts
│   ├── snapshot-execution/          # Ejecución y orquestación
│   │   ├── snapshot-execution.module.ts
│   │   ├── snapshot-execution.service.ts  # Orquestador principal
│   │   ├── snapshot-scheduler.service.ts  # Cron jobs
│   │   └── snapshot-monitor.service.ts    # Monitoreo de tareas async
│   ├── audit-log/                   # Logs de auditoría
│   │   ├── audit-log.module.ts
│   │   ├── audit-log.controller.ts
│   │   └── audit-log.service.ts
│   └── health/                      # Health checks
│       ├── health.module.ts
│       └── health.controller.ts
└── shared/
    └── supabase/
        └── supabase-realtime.service.ts  # Notificaciones Realtime
```

### Descripción de Módulos

#### `auth` - Autenticación SSO
- No maneja usuarios propios
- Valida tokens JWT emitidos por `adn-sso-api`
- Implementa el flujo OAuth2 Authorization Code con PKCE
- Provee un guard (`SsoAuthGuard`) que protege todos los endpoints

#### `netcup` - Cliente API Netcup
- Encapsula todas las llamadas a la API REST de Netcup
- Maneja autenticación OAuth Device Flow con Netcup
- Provee servicios para: servidores, snapshots, tareas
- Implementa retry logic y rate limiting

#### `snapshot-config` - Configuración de Automatización
- CRUD de configuraciones de snapshot por servidor
- Cada config incluye: serverId de Netcup, cron expression, diskName, onlineSnapshot, shutdownBefore, startupAfter, retentionDays, maxSnapshots, enabled
- Validaciones de negocio (ej: no permitir dos configs para el mismo servidor)

#### `snapshot-execution` - Motor de Ejecución
- **Scheduler**: Lee las configs activas y programa cron jobs dinámicos
- **Orchestrator**: Ejecuta el flujo completo (validar → apagar → snapshot → encender → limpiar)
- **Monitor**: Polling de tareas asíncronas de Netcup hasta completar
- Escribe en `snapshot_executions` y `snapshot_logs` durante el proceso
- Actualiza Supabase para que el frontend reciba cambios en tiempo real

#### `audit-log` - Auditoría
- Registra acciones del usuario (crear/editar/eliminar configs)
- Registra eventos del sistema (inicio/fin de snapshot, errores, recuperaciones)
- Endpoint para consultar logs con filtros

## Componentes del Frontend (Next.js)

### Estructura

```
app/
├── (auth)/                          # Rutas públicas
│   ├── signin/page.tsx              # Redirige al SSO
│   └── callback/page.tsx            # Callback OAuth
├── (protected)/                     # Rutas protegidas
│   ├── layout.tsx                   # Demo6Layout (Metronic)
│   ├── page.tsx                     # Redirect a /snapshots
│   └── snapshots/
│       ├── page.tsx                 # Dashboard principal
│       ├── configs/
│       │   ├── page.tsx             # Lista de configs
│       │   ├── new/page.tsx         # Crear nueva config
│       │   └── [id]/edit/page.tsx   # Editar config
│       └── [executionId]/page.tsx   # Detalle de ejecución
├── components/
│   ├── layouts/                     # Layout Metronic Demo6
│   ├── snapshots/
│   │   ├── snapshot-dashboard.tsx   # Dashboard con tabs
│   │   ├── execution-list.tsx       # Lista de ejecuciones
│   │   ├── execution-detail.tsx     # Detalle con logs
│   │   ├── config-list.tsx          # Lista de configs
│   │   ├── config-form.tsx          # Form crear/editar
│   │   └── server-selector.tsx      # Selector de servidor Netcup
│   └── common/
│       ├── status-badge.tsx
│       └── realtime-indicator.tsx
├── hooks/
│   ├── use-auth.ts                  # Hook de autenticación SSO
│   ├── use-snapshot-realtime.ts     # Hook Supabase Realtime
│   └── use-netcup-servers.ts        # Hook para listar servidores
├── services/
│   ├── api.ts                       # Cliente HTTP base
│   ├── auth.service.ts              # Servicio OAuth SSO
│   ├── snapshot-config.service.ts
│   └── snapshot-execution.service.ts
├── providers/
│   ├── auth-provider.tsx
│   ├── query-provider.tsx           # React Query
│   └── theme-provider.tsx
└── lib/
    ├── supabase.ts                  # Cliente Supabase (solo Realtime)
    └── utils.ts
```

## Flujo de Datos Principal

### Creación de Configuración de Snapshot

```
Usuario → Frontend → POST /api/snapshot-configs → Backend
  → Valida JWT SSO
  → Valida que el servidor existe en Netcup (GET /servers/:id)
  → Crea registro en snapshot_configs
  → Registra en audit_logs
  → Scheduler recarga configs activas
  → Responde al frontend
```

### Ejecución Automática de Snapshot

```
Scheduler (Cron) → snapshot-execution.service
  1. Lee configs activas cuyo cron coincide
  2. Para cada config:
     a. Crea registro en snapshot_executions (status: STARTED)
        → Supabase Realtime notifica al frontend
     b. Valida pre-condiciones:
        - Servidor accesible en Netcup
        - Dry-run del snapshot
     c. Si shutdownBefore=true y servidor está running:
        - POST /servers/:id/stop
        - Polling hasta state=shutoff
        - Log: "Servidor apagado"
     d. POST /servers/:id/snapshots (crear snapshot)
        - Log: "Snapshot iniciado"
     e. Polling de tarea Netcup hasta completar
        - Actualiza progreso en snapshot_executions
        → Supabase Realtime notifica al frontend
     f. Si startupAfter=true:
        - POST /servers/:id/start
        - Log: "Servidor encendido"
     g. Limpieza de snapshots antiguos
     h. Actualiza snapshot_executions (status: COMPLETED)
        → Supabase Realtime notifica al frontend
  3. Si hay error en cualquier paso:
     - Intenta recuperación (encender servidor si quedó apagado)
     - Actualiza snapshot_executions (status: FAILED)
     - Registra error en logs
     → Supabase Realtime notifica al frontend
```

## Patrones de Diseño Aplicados

| Patrón | Uso |
|--------|-----|
| **Repository Pattern** | Prisma service como capa de acceso a datos |
| **Strategy Pattern** | Diferentes estrategias de snapshot (online vs offline) |
| **Observer Pattern** | Supabase Realtime para notificaciones |
| **Circuit Breaker** | Protección contra fallos en API Netcup |
| **Retry Pattern** | Reintentos en llamadas a Netcup con backoff exponencial |
| **Guard Pattern** | NestJS guards para autenticación SSO |
| **Interceptor Pattern** | Logging automático de auditoría |
| **DTO Pattern** | Validación de entrada con class-validator |
| **Module Pattern** | Módulos NestJS con responsabilidad única |

## Seguridad

- **Autenticación**: JWT emitido por SSO de ADN, validado en cada request
- **Autorización**: Basada en roles del SSO (admin, operator, viewer)
- **CORS**: Configurado para permitir solo el dominio del frontend
- **Rate Limiting**: Protección contra abuso de endpoints
- **Secrets**: Variables de entorno, nunca hardcodeados
- **Netcup OAuth**: Tokens almacenados de forma segura, renovados automáticamente
- **HTTPS**: Obligatorio en producción
- **Input Validation**: class-validator en todos los DTOs
- **Audit Trail**: Toda acción queda registrada

## Escalabilidad

- **Horizontal**: El backend puede correr en múltiples instancias (con lock distribuido para el scheduler)
- **Vertical**: Supabase escala automáticamente
- **Caching**: Datos de servidores Netcup cacheados en memoria con TTL corto
- **Async Processing**: Snapshots se ejecutan de forma asíncrona, no bloquean el API
- **Connection Pooling**: Supabase provee PgBouncer para pooling de conexiones
