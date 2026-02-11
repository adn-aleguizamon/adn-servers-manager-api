# API Endpoints - ADN Servers Manager

Base URL: `http://localhost:4000`

## 📋 Índice

- [Autenticación](#autenticación)
- [Usuarios](#usuarios)
- [Netcup - Autenticación OAuth](#netcup---autenticación-oauth)
- [Netcup - Servidores](#netcup---servidores)
- [Netcup - Snapshots](#netcup---snapshots)
- [Netcup - Métricas](#netcup---métricas)
- [Netcup - Logs](#netcup---logs)
- [Netcup - Tareas](#netcup---tareas)
- [Netcup - Debug](#netcup---debug)
- [Health Check](#health-check)

---

## 🔐 Autenticación

### POST /api/auth/register
Registrar un nuevo usuario.

**Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**Respuesta:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "viewer"
  },
  "accessToken": "jwt-token",
  "refreshToken": "refresh-token"
}
```

### POST /api/auth/login
Iniciar sesión.

**Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Respuesta:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "admin"
  },
  "accessToken": "jwt-token",
  "refreshToken": "refresh-token"
}
```

### POST /api/auth/refresh
Renovar el access token.

**Body:**
```json
{
  "refreshToken": "refresh-token"
}
```

**Respuesta:**
```json
{
  "accessToken": "new-jwt-token"
}
```

### POST /api/auth/logout
Cerrar sesión.

**Headers:**
```
Authorization: Bearer {token}
```

---

## 👥 Usuarios

### GET /api/users
Listar usuarios (solo admin).

**Headers:**
```
Authorization: Bearer {token}
```

**Query params:**
- `page`: número de página (default: 1)
- `limit`: resultados por página (default: 20)
- `search`: buscar por nombre o email
- `role`: filtrar por rol (admin, operator, viewer)

**Respuesta:**
```json
{
  "data": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "name": "John Doe",
      "role": "admin",
      "createdAt": "2026-02-04T20:00:00.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 5,
      "totalPages": 1
    }
  }
}
```

### GET /api/users/:id
Obtener un usuario específico.

### PATCH /api/users/:id
Actualizar un usuario.

### DELETE /api/users/:id
Eliminar un usuario.

---

## 🔑 Netcup - Autenticación OAuth

### GET /api/netcup/auth/status
Verificar estado de autenticación OAuth con Netcup.

**Headers:**
```
Authorization: Bearer {token}
```

**Respuesta:**
```json
{
  "success": true,
  "data": {
    "authenticated": true,
    "expiresAt": "2026-02-05T20:00:00.000Z",
    "message": "Netcup OAuth token is active"
  }
}
```

### POST /api/netcup/auth/device-flow/start
Iniciar flujo de autenticación OAuth Device Flow.

**Respuesta:**
```json
{
  "success": true,
  "data": {
    "userCode": "ABCD-1234",
    "verificationUri": "https://www.servercontrolpanel.de/oauth/device",
    "expiresIn": 600,
    "deviceCode": "device-code-uuid",
    "instructions": [
      "1. Open the verification URL in your browser",
      "2. Enter your Netcup credentials",
      "3. Accept the permissions requested",
      "4. Call the /complete endpoint with the device code"
    ]
  }
}
```

### POST /api/netcup/auth/device-flow/complete
Completar autenticación OAuth.

**Body:**
```json
{
  "deviceCode": "device-code-uuid"
}
```

### POST /api/netcup/auth/refresh
Renovar token de acceso de Netcup.

### POST /api/netcup/auth/revoke
Revocar token de Netcup.

---

## 🖥️ Netcup - Servidores

### GET /api/netcup/servers
Listar todos los servidores.

**Headers:**
```
Authorization: Bearer {token}
```

**Query params:**
- `page`: número de página
- `limit`: resultados por página
- `name`: filtrar por nombre
- `ip`: filtrar por IP
- `q`: búsqueda general

**Respuesta:**
```json
{
  "data": [
    {
      "id": 1,
      "externalId": 811309,
      "name": "v2202512320445413168",
      "nickname": "NUBE4",
      "hostname": "v2202512320445413168.happysrv.de",
      "state": "running",
      "cpuCores": null,
      "ramMb": null,
      "diskGb": null,
      "ipv4Addresses": ["159.195.75.30"],
      "ipv6Addresses": [],
      "lastSyncAt": "2026-02-04T20:00:00.000Z"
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

### GET /api/netcup/servers/:id
Obtener un servidor específico.

**Query params:**
- `loadLiveInfo`: cargar información en vivo (default: true)

**Respuesta:**
```json
{
  "id": 3,
  "externalId": 831117,
  "name": "v2202601320445429944",
  "nickname": "NUBE11",
  "hostname": "v2202601320445429944.hotsrv.de",
  "state": "running",
  "liveInfo": {
    "state": "RUNNING",
    "cpuCount": 24,
    "currentServerMemoryInMiB": 131072,
    "disks": [
      {
        "dev": "vda",
        "capacityInMiB": 4194304,
        "allocationInMiB": 29170
      }
    ],
    "interfaces": [...]
  }
}
```

### POST /api/netcup/servers/:id/sync
Sincronizar servidor con Netcup API.

**Respuesta:**
```json
{
  "id": 3,
  "name": "v2202601320445429944",
  "state": "running",
  "lastSyncAt": "2026-02-04T21:00:00.000Z",
  "message": "Server synchronized successfully"
}
```

### POST /api/netcup/servers/:id/start
Encender servidor.

**Respuesta:**
```json
{
  "message": "Server start initiated",
  "task": {
    "id": 1,
    "uuid": "abc-123-uuid",
    "state": "PENDING"
  }
}
```

### POST /api/netcup/servers/:id/stop
Apagar servidor.

**Respuesta:**
```json
{
  "message": "Server stop initiated",
  "task": {
    "id": 2,
    "uuid": "def-456-uuid",
    "state": "PENDING"
  }
}
```

### POST /api/netcup/servers/:id/restart
Reiniciar servidor.

**Respuesta:**
```json
{
  "message": "Server restart initiated",
  "task": {
    "id": 3,
    "uuid": "ghi-789-uuid",
    "state": "PENDING"
  }
}
```

### PATCH /api/netcup/servers/:id/state
Cambiar estado del servidor (método avanzado).

**Query params:**
- `stateOption`: POWERCYCLE, RESET, POWEROFF

**Body:**
```json
{
  "state": "ON"
}
```

### PATCH /api/netcup/servers/:id/hostname
Actualizar hostname del servidor.

**Body:**
```json
{
  "hostname": "new-hostname.example.com"
}
```

### PATCH /api/netcup/servers/:id/nickname
Actualizar nickname del servidor.

**Body:**
```json
{
  "nickname": "Mi Servidor"
}
```

### GET /api/netcup/servers/test-connection
Información sobre configuración de Netcup API.

---

## 📸 Netcup - Snapshots

### GET /api/netcup/servers/:serverId/snapshots
Listar snapshots de un servidor.

**Query params:**
- `sortBy`: name, createdAt, size, state
- `order`: asc, desc

**Respuesta:**
```json
[
  {
    "id": 1,
    "serverId": 3,
    "externalName": "backup-2026-02-04",
    "name": "backup-2026-02-04",
    "description": "Backup antes de actualización",
    "size": 10737418240,
    "state": "available",
    "createdAt": "2026-02-04T16:00:00.000Z"
  }
]
```

### GET /api/netcup/servers/:serverId/snapshots/:name
Obtener un snapshot específico.

### POST /api/netcup/servers/:serverId/snapshots/dryrun
Validar si se puede crear un snapshot.

**Body:**
```json
{
  "diskName": "vda",
  "onlineSnapshot": false
}
```

**Respuesta:**
```json
{
  "canCreate": true,
  "errors": []
}
```

### POST /api/netcup/servers/:serverId/snapshots
Crear un snapshot.

**Body:**
```json
{
  "name": "backup-2026-02-04",
  "description": "Backup antes de actualización",
  "diskName": "vda",
  "onlineSnapshot": false
}
```

**Respuesta:**
```json
{
  "id": 1,
  "name": "backup-2026-02-04",
  "state": "creating",
  "task": {
    "uuid": "task-uuid",
    "state": "PENDING"
  }
}
```

### POST /api/netcup/servers/:serverId/snapshots/:name/revert
Revertir a un snapshot.

**Respuesta:**
```json
{
  "message": "Snapshot revert initiated",
  "task": {
    "uuid": "task-uuid",
    "state": "PENDING"
  }
}
```

### POST /api/netcup/servers/:serverId/snapshots/:name/export
Exportar un snapshot.

### DELETE /api/netcup/servers/:serverId/snapshots/:name
Eliminar un snapshot.

---

## 📊 Netcup - Métricas

### GET /api/netcup/servers/:serverId/metrics/cpu
Obtener métricas de CPU.

**Query params:**
- `startDate`: fecha inicio (ISO 8601)
- `endDate`: fecha fin (ISO 8601)
- `interval`: 5m, 15m, 1h, 1d

**Respuesta:**
```json
{
  "data": [
    {
      "timestamp": "2026-02-04T20:00:00.000Z",
      "value": 45.5
    }
  ]
}
```

### GET /api/netcup/servers/:serverId/metrics/disk
Obtener métricas de disco.

### GET /api/netcup/servers/:serverId/metrics/network
Obtener métricas de red.

---

## 📝 Netcup - Logs

### GET /api/netcup/servers/:serverId/logs
Obtener logs del servidor.

**Query params:**
- `startDate`: fecha inicio
- `endDate`: fecha fin
- `level`: info, warning, error
- `limit`: número de logs

**Respuesta:**
```json
{
  "data": [
    {
      "timestamp": "2026-02-04T20:00:00.000Z",
      "level": "info",
      "message": "Server started successfully"
    }
  ]
}
```

---

## ⚙️ Netcup - Tareas

### GET /api/netcup/tasks
Listar todas las tareas.

**Query params:**
- `page`: número de página
- `limit`: resultados por página
- `state`: PENDING, RUNNING, COMPLETED, FAILED
- `serverId`: filtrar por servidor

**Respuesta:**
```json
{
  "data": [
    {
      "id": 1,
      "uuid": "445328ee-a193-42b0-bacc-394993c20cf2",
      "serverId": 3,
      "name": "Stop server",
      "state": "COMPLETED",
      "progress": 100,
      "startedAt": "2026-02-04T21:00:00.000Z",
      "finishedAt": "2026-02-04T21:02:00.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 10,
      "totalPages": 1
    }
  }
}
```

### GET /api/netcup/tasks/:uuid
Obtener una tarea específica.

**Respuesta:**
```json
{
  "id": 4,
  "uuid": "445328ee-a193-42b0-bacc-394993c20cf2",
  "serverId": 3,
  "name": "Stop server",
  "state": "PENDING",
  "progress": 0,
  "message": null,
  "startedAt": "2026-02-04T21:28:00.000Z",
  "finishedAt": null
}
```

### POST /api/netcup/tasks/:uuid/sync
Sincronizar estado de una tarea con Netcup API.

---

## 🐛 Netcup - Debug

### GET /api/netcup/debug/servers-raw
Obtener respuesta raw de la API de Netcup para servidores.

**Respuesta:**
```json
{
  "success": true,
  "data": [
    {
      "id": 831117,
      "name": "v2202601320445429944",
      "disabled": false,
      "hostname": "v2202601320445429944.hotsrv.de",
      "nickname": "NUBE11",
      "template": {...},
      "serverLiveInfo": {...}
    }
  ],
  "message": "Raw response from Netcup API"
}
```

### GET /api/netcup/debug/servers/:id/check
Verificar servidor en base de datos local y Netcup API.

**Respuesta:**
```json
{
  "success": true,
  "localServer": {
    "id": 3,
    "externalId": 831117,
    "name": "v2202601320445429944",
    "state": "running"
  },
  "netcupServer": {
    "id": 831117,
    "name": "v2202601320445429944",
    "disabled": false,
    "serverLiveInfo": {...}
  },
  "message": "Server found in both local DB and Netcup API"
}
```

---

## 🏥 Health Check

### GET /api/health
Verificar estado del backend.

**Respuesta:**
```json
{
  "status": "ok",
  "info": {
    "database": {
      "status": "up"
    },
    "memory_heap": {
      "status": "up"
    },
    "memory_rss": {
      "status": "up"
    }
  },
  "error": {},
  "details": {
    "database": {
      "status": "up"
    },
    "memory_heap": {
      "status": "up"
    },
    "memory_rss": {
      "status": "up"
    }
  }
}
```

### GET /api/health/db
Verificar conexión a base de datos.

---

## 🔒 Roles y Permisos

- **admin**: Acceso completo a todos los endpoints
- **operator**: Puede gestionar servidores, snapshots, ver métricas y logs
- **viewer**: Solo puede ver información (GET endpoints)

---

## 📝 Notas Importantes

1. **Autenticación**: Todos los endpoints (excepto `/auth/login`, `/auth/register`, `/auth/refresh`) requieren el header `Authorization: Bearer {token}`.

2. **Tareas Asíncronas**: Las operaciones de start, stop, restart y snapshots son asíncronas. Devuelven una tarea que debe ser monitoreada con `/api/netcup/tasks/:uuid`.

3. **Sincronización**: El sistema sincroniza automáticamente:
   - Tareas pendientes cada 30 segundos
   - Servidores bajo demanda (manual con `/sync`)

4. **OAuth Netcup**: Antes de usar los endpoints de Netcup, debes autenticarte con OAuth usando `/api/netcup/auth/device-flow/start`.

5. **Snapshots con UEFI**: Los servidores con UEFI habilitado no permiten snapshots online. Debes usar `"onlineSnapshot": false` o apagar el servidor primero.

---

## 🚀 Ejemplos de Uso

### Flujo completo para crear un snapshot:

```bash
# 1. Verificar autenticación OAuth
GET /api/netcup/auth/status

# 2. Apagar el servidor
POST /api/netcup/servers/3/stop

# 3. Esperar a que se apague (verificar estado)
GET /api/netcup/servers/3

# 4. Crear snapshot
POST /api/netcup/servers/3/snapshots
{
  "name": "backup-2026-02-04",
  "description": "Backup antes de actualización",
  "diskName": "vda",
  "onlineSnapshot": false
}

# 5. Encender el servidor
POST /api/netcup/servers/3/start
```

---

**Última actualización:** 4 de febrero de 2026
