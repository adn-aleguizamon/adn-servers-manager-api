# 03 - API Endpoints (Backend)

## Base URL

```
http://localhost:4000/api
```

Todos los endpoints (excepto `/auth/*` y `/health`) requieren autenticación SSO via header `Authorization: Bearer {token}` o cookie `access_token`.

---

## 🔐 Autenticación SSO

### GET /api/auth/login

Redirige al flujo OAuth2 del SSO de ADN.

**Flujo:**
1. El frontend llama a este endpoint
2. El backend genera `code_verifier` y `code_challenge` (PKCE)
3. Redirige al SSO: `GET {SSO_URL}/oauth/authorize?client_id=...&redirect_uri=...&response_type=code&code_challenge=...`

### GET /api/auth/callback

Callback OAuth2. Recibe el `authorization_code` del SSO y lo intercambia por tokens.

**Query params:**
- `code`: Authorization code del SSO
- `state`: State para CSRF protection

**Respuesta:**
```json
{
  "user": {
    "id": "uuid",
    "email": "usuario@adn.com",
    "firstName": "Juan",
    "lastName": "Pérez",
    "role": "admin",
    "tenantId": "uuid"
  },
  "accessToken": "jwt-token",
  "refreshToken": "refresh-token"
}
```

### POST /api/auth/refresh

Renueva el access token usando el refresh token.

**Body:**
```json
{
  "refreshToken": "refresh-token"
}
```

### POST /api/auth/logout

Cierra sesión. Revoca tokens en el SSO.

### GET /api/auth/me

Retorna el perfil del usuario autenticado (datos del SSO).

**Respuesta:**
```json
{
  "id": "uuid",
  "email": "usuario@adn.com",
  "firstName": "Juan",
  "lastName": "Pérez",
  "role": "admin",
  "tenantId": "uuid",
  "tenantName": "ADN Software"
}
```

---

## ⚙️ Configuración de Snapshots Automáticos

### GET /api/snapshot-configs

Lista todas las configuraciones de snapshots automáticos.

**Query params:**
- `page`: número de página (default: 1)
- `limit`: resultados por página (default: 20)
- `enabled`: filtrar por estado (true/false)
- `search`: buscar por nombre de servidor

**Respuesta:**
```json
{
  "data": [
    {
      "id": "uuid",
      "netcupServerId": 831117,
      "netcupServerName": "NUBE11",
      "schedule": "0 2 * * *",
      "timezone": "America/Caracas",
      "diskName": "vda",
      "onlineSnapshot": false,
      "shutdownBefore": true,
      "startupAfter": true,
      "retentionDays": 30,
      "maxSnapshots": 10,
      "enabled": true,
      "description": "Backup nocturno NUBE11",
      "createdBy": "usuario@adn.com",
      "createdAt": "2026-02-11T10:00:00.000Z",
      "updatedAt": "2026-02-11T10:00:00.000Z",
      "lastExecution": {
        "id": "uuid",
        "status": "COMPLETED",
        "startedAt": "2026-02-11T06:00:00.000Z",
        "completedAt": "2026-02-11T06:15:00.000Z"
      },
      "nextExecutionAt": "2026-02-12T06:00:00.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 3,
      "totalPages": 1
    }
  }
}
```

### GET /api/snapshot-configs/:id

Obtener una configuración específica con su historial reciente.

**Respuesta:**
```json
{
  "id": "uuid",
  "netcupServerId": 831117,
  "netcupServerName": "NUBE11",
  "schedule": "0 2 * * *",
  "timezone": "America/Caracas",
  "diskName": "vda",
  "onlineSnapshot": false,
  "shutdownBefore": true,
  "startupAfter": true,
  "retentionDays": 30,
  "maxSnapshots": 10,
  "enabled": true,
  "description": "Backup nocturno NUBE11",
  "createdBy": "usuario@adn.com",
  "updatedBy": null,
  "createdAt": "2026-02-11T10:00:00.000Z",
  "updatedAt": "2026-02-11T10:00:00.000Z",
  "recentExecutions": [
    {
      "id": "uuid",
      "status": "COMPLETED",
      "startedAt": "2026-02-11T06:00:00.000Z",
      "completedAt": "2026-02-11T06:15:00.000Z",
      "snapshotName": "auto-831117-2026-02-11"
    }
  ]
}
```

### POST /api/snapshot-configs

Crear una nueva configuración de snapshot automático.

**Body:**
```json
{
  "netcupServerId": 831117,
  "schedule": "0 2 * * *",
  "timezone": "America/Caracas",
  "diskName": "vda",
  "onlineSnapshot": false,
  "shutdownBefore": true,
  "startupAfter": true,
  "retentionDays": 30,
  "maxSnapshots": 10,
  "description": "Backup nocturno NUBE11"
}
```

**Validaciones:**
- `netcupServerId` debe existir en Netcup (se verifica con la API)
- `schedule` debe ser una expresión cron válida
- No puede existir otra config para el mismo `netcupServerId`
- `retentionDays` mínimo 1, máximo 365
- `maxSnapshots` mínimo 1, máximo 50

**Respuesta (201):**
```json
{
  "id": "uuid",
  "netcupServerId": 831117,
  "netcupServerName": "NUBE11",
  "schedule": "0 2 * * *",
  "enabled": true,
  "createdAt": "2026-02-11T10:00:00.000Z"
}
```

### PATCH /api/snapshot-configs/:id

Actualizar una configuración existente.

**Body (parcial):**
```json
{
  "schedule": "0 3 * * *",
  "retentionDays": 15,
  "enabled": false
}
```

**Respuesta:**
```json
{
  "id": "uuid",
  "netcupServerId": 831117,
  "netcupServerName": "NUBE11",
  "schedule": "0 3 * * *",
  "retentionDays": 15,
  "enabled": false,
  "updatedBy": "usuario@adn.com",
  "updatedAt": "2026-02-11T12:00:00.000Z"
}
```

### DELETE /api/snapshot-configs/:id

Eliminar una configuración. También cancela cualquier ejecución en curso.

**Respuesta (200):**
```json
{
  "message": "Configuración eliminada exitosamente",
  "id": "uuid"
}
```

### PATCH /api/snapshot-configs/:id/toggle

Habilitar o deshabilitar una configuración (pausar/reanudar).

**Respuesta:**
```json
{
  "id": "uuid",
  "enabled": false,
  "message": "Automatización pausada"
}
```

---

## 📸 Ejecuciones de Snapshots

### GET /api/snapshot-executions

Lista las ejecuciones de snapshots (historial).

**Query params:**
- `page`: número de página (default: 1)
- `limit`: resultados por página (default: 20)
- `configId`: filtrar por configuración
- `netcupServerId`: filtrar por servidor
- `status`: filtrar por estado (PENDING, COMPLETED, FAILED, etc.)
- `from`: fecha inicio (ISO 8601)
- `to`: fecha fin (ISO 8601)

**Respuesta:**
```json
{
  "data": [
    {
      "id": "uuid",
      "configId": "uuid",
      "netcupServerId": 831117,
      "serverName": "NUBE11",
      "snapshotName": "auto-831117-2026-02-11",
      "status": "COMPLETED",
      "progress": 100,
      "serverWasShutdown": true,
      "serverWasStarted": true,
      "snapshotsCleaned": 2,
      "snapshotSize": 10737418240,
      "startedAt": "2026-02-11T06:00:00.000Z",
      "completedAt": "2026-02-11T06:15:00.000Z",
      "triggeredBy": "scheduler"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50,
      "totalPages": 3
    }
  }
}
```

### GET /api/snapshot-executions/:id

Detalle de una ejecución específica con logs.

**Respuesta:**
```json
{
  "id": "uuid",
  "configId": "uuid",
  "netcupServerId": 831117,
  "serverName": "NUBE11",
  "snapshotName": "auto-831117-2026-02-11",
  "netcupTaskUuid": "445328ee-a193-42b0-bacc-394993c20cf2",
  "status": "COMPLETED",
  "progress": 100,
  "errorMessage": null,
  "snapshotSize": 10737418240,
  "serverWasShutdown": true,
  "serverWasStarted": true,
  "snapshotsCleaned": 2,
  "startedAt": "2026-02-11T06:00:00.000Z",
  "completedAt": "2026-02-11T06:15:00.000Z",
  "triggeredBy": "scheduler",
  "logs": [
    {
      "id": "uuid",
      "level": "info",
      "message": "Iniciando ejecución de snapshot automático",
      "metadata": null,
      "createdAt": "2026-02-11T06:00:00.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Validación pre-snapshot exitosa",
      "metadata": { "dryRunErrors": [] },
      "createdAt": "2026-02-11T06:00:01.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Apagando servidor (shutdownBefore=true)",
      "metadata": { "previousState": "running" },
      "createdAt": "2026-02-11T06:00:02.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Servidor apagado exitosamente",
      "metadata": { "waitTimeMs": 45000 },
      "createdAt": "2026-02-11T06:00:47.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Snapshot creado, esperando tarea de Netcup",
      "metadata": { "taskUuid": "445328ee-..." },
      "createdAt": "2026-02-11T06:00:48.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Tarea de Netcup completada",
      "metadata": { "taskState": "finished", "durationMs": 780000 },
      "createdAt": "2026-02-11T06:13:48.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Servidor encendido exitosamente",
      "createdAt": "2026-02-11T06:14:00.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Limpieza: 2 snapshots antiguos eliminados",
      "metadata": { "deleted": ["auto-831117-2026-01-10", "auto-831117-2026-01-11"] },
      "createdAt": "2026-02-11T06:14:30.000Z"
    },
    {
      "id": "uuid",
      "level": "info",
      "message": "Ejecución completada exitosamente",
      "createdAt": "2026-02-11T06:15:00.000Z"
    }
  ]
}
```

### GET /api/snapshot-executions/active

Lista las ejecuciones actualmente en curso.

**Respuesta:**
```json
{
  "data": [
    {
      "id": "uuid",
      "netcupServerId": 831117,
      "serverName": "NUBE11",
      "status": "CREATING_SNAPSHOT",
      "progress": 45,
      "startedAt": "2026-02-11T06:00:00.000Z"
    }
  ]
}
```

---

## 🖥️ Servidores Netcup (Proxy)

Estos endpoints son proxy a la API de Netcup. No almacenan datos localmente.

### GET /api/netcup/servers

Lista los servidores disponibles en Netcup.

**Respuesta:**
```json
{
  "data": [
    {
      "id": 831117,
      "name": "v2202601320445429944",
      "nickname": "NUBE11",
      "hostname": "v2202601320445429944.hotsrv.de",
      "state": "running",
      "hasSnapshotConfig": true
    }
  ]
}
```

> El campo `hasSnapshotConfig` se enriquece localmente consultando `snapshot_configs`.

### GET /api/netcup/servers/:id

Detalle de un servidor con info en vivo.

### GET /api/netcup/servers/:serverId/snapshots

Lista los snapshots existentes de un servidor (datos de Netcup).

---

## 🔑 Autenticación Netcup OAuth

### GET /api/netcup/auth/status

Estado de la conexión OAuth con Netcup.

**Respuesta:**
```json
{
  "authenticated": true,
  "expiresAt": "2026-03-11T10:00:00.000Z"
}
```

### POST /api/netcup/auth/device-flow/start

Inicia el flujo OAuth Device Flow con Netcup.

**Respuesta:**
```json
{
  "userCode": "ABCD-1234",
  "verificationUri": "https://www.servercontrolpanel.de/oauth/device",
  "expiresIn": 600,
  "deviceCode": "device-code-uuid"
}
```

### POST /api/netcup/auth/device-flow/complete

Completa el flujo OAuth con Netcup.

### POST /api/netcup/auth/revoke

Revoca la conexión OAuth con Netcup.

---

## 📋 Logs de Auditoría

### GET /api/audit-logs

Lista los logs de auditoría.

**Query params:**
- `page`: número de página (default: 1)
- `limit`: resultados por página (default: 50)
- `action`: filtrar por acción
- `entityType`: filtrar por tipo de entidad
- `userEmail`: filtrar por usuario
- `from`: fecha inicio
- `to`: fecha fin

**Respuesta:**
```json
{
  "data": [
    {
      "id": "uuid",
      "userEmail": "usuario@adn.com",
      "action": "config.created",
      "entityType": "snapshot_config",
      "entityId": "uuid",
      "changes": {
        "netcupServerId": 831117,
        "schedule": "0 2 * * *"
      },
      "ipAddress": "192.168.1.1",
      "createdAt": "2026-02-11T10:00:00.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 120,
      "totalPages": 3
    }
  }
}
```

---

## 🏥 Health Check

### GET /api/health

**Respuesta:**
```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up" },
    "netcupApi": { "status": "up", "authenticated": true },
    "scheduler": { "status": "up", "activeJobs": 3 }
  }
}
```

---

## 📝 Códigos de Error

| Código | Significado |
|--------|------------|
| 400 | Bad Request - Datos inválidos |
| 401 | Unauthorized - Token SSO inválido o expirado |
| 403 | Forbidden - Sin permisos para la acción |
| 404 | Not Found - Recurso no encontrado |
| 409 | Conflict - Ya existe config para ese servidor |
| 422 | Unprocessable Entity - Validación de negocio fallida |
| 429 | Too Many Requests - Rate limit excedido |
| 500 | Internal Server Error |
| 502 | Bad Gateway - Error al comunicarse con Netcup API |
| 503 | Service Unavailable - Netcup API no disponible |
