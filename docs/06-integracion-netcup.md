# 06 - Integración con API de Netcup

## Autenticación con Netcup

Netcup utiliza **OAuth2 Device Flow** para autenticar aplicaciones. Los tokens se almacenan en la tabla `netcup_oauth_tokens` de nuestra base de datos.

### Flujo OAuth Device Flow

```
┌──────────┐     ┌──────────────┐     ┌──────────────────────┐
│ Frontend │     │  Backend     │     │  Netcup OAuth Server │
└────┬─────┘     └──────┬───────┘     └──────────┬───────────┘
     │                  │                        │
     │ 1. Iniciar auth  │                        │
     │─────────────────>│                        │
     │                  │ 2. POST /oauth/device   │
     │                  │───────────────────────>│
     │                  │                        │
     │                  │ 3. {userCode,          │
     │                  │    verificationUri}    │
     │                  │<───────────────────────│
     │                  │                        │
     │ 4. Mostrar código│                        │
     │<─────────────────│                        │
     │                  │                        │
     │ 5. Usuario va a verificationUri           │
     │   e ingresa userCode en Netcup            │
     │                  │                        │
     │ 6. Completar     │                        │
     │─────────────────>│                        │
     │                  │ 7. POST /oauth/token    │
     │                  │───────────────────────>│
     │                  │                        │
     │                  │ 8. {access_token,      │
     │                  │    refresh_token}      │
     │                  │<───────────────────────│
     │                  │                        │
     │                  │ 9. Guardar en BD       │
     │                  │                        │
     │ 10. Conectado ✅ │                        │
     │<─────────────────│                        │
```

### Renovación Automática de Tokens

El backend debe renovar automáticamente el token de Netcup antes de que expire:

```typescript
@Injectable()
export class NetcupAuthService {
  
  async getValidToken(): Promise<string> {
    const token = await this.prisma.netcupOAuthToken.findFirst({
      where: { isActive: true },
    });
    
    if (!token) {
      throw new ServiceUnavailableException('Netcup no está conectado');
    }
    
    // Si expira en menos de 5 minutos, renovar
    const fiveMinutes = 5 * 60 * 1000;
    if (token.expiresAt.getTime() - Date.now() < fiveMinutes) {
      return this.refreshToken(token);
    }
    
    return token.accessToken;
  }
  
  private async refreshToken(token: NetcupOAuthToken): Promise<string> {
    const response = await this.httpService.axiosRef.post(
      'https://www.servercontrolpanel.de/oauth/token',
      {
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken,
      },
    );
    
    await this.prisma.netcupOAuthToken.update({
      where: { id: token.id },
      data: {
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token,
        expiresAt: new Date(Date.now() + response.data.expires_in * 1000),
      },
    });
    
    return response.data.access_token;
  }
}
```

## Endpoints de Netcup que Utilizamos

Basado en el análisis de `docs-new/API_ENDPOINTS.md`, estos son los endpoints de Netcup que nuestro sistema consume:

### Servidores

| Método | Endpoint | Uso en nuestro sistema |
|--------|----------|----------------------|
| `GET /servers` | Lista servidores | Selector de servidor en el formulario de config |
| `GET /servers/:id` | Detalle servidor | Validar que el servidor existe, obtener estado |
| `POST /servers/:id/stop` | Apagar servidor | Antes del snapshot (si `shutdownBefore=true`) |
| `POST /servers/:id/start` | Encender servidor | Después del snapshot (si `startupAfter=true`) |

### Snapshots

| Método | Endpoint | Uso en nuestro sistema |
|--------|----------|----------------------|
| `GET /servers/:id/snapshots` | Lista snapshots | Mostrar snapshots existentes, calcular limpieza |
| `GET /servers/:id/snapshots/:name` | Detalle snapshot | Obtener info de un snapshot específico |
| `POST /servers/:id/snapshots/dryrun` | Dry-run | Validación pre-snapshot |
| `POST /servers/:id/snapshots` | Crear snapshot | Ejecución del snapshot automático |
| `DELETE /servers/:id/snapshots/:name` | Eliminar snapshot | Limpieza de snapshots antiguos |

### Tareas

| Método | Endpoint | Uso en nuestro sistema |
|--------|----------|----------------------|
| `GET /tasks/:uuid` | Estado de tarea | Monitoreo de tareas asíncronas (stop, start, snapshot) |

## Cliente HTTP para Netcup

```typescript
// src/modules/netcup/netcup-api.service.ts
@Injectable()
export class NetcupApiService {
  private readonly baseUrl = 'https://www.servercontrolpanel.de/api/v1';
  private readonly logger = new Logger(NetcupApiService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly netcupAuthService: NetcupAuthService,
  ) {}

  async get<T>(path: string, params?: Record<string, any>): Promise<T> {
    const token = await this.netcupAuthService.getValidToken();
    
    const response = await this.withRetry(() =>
      this.httpService.axiosRef.get(`${this.baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        params,
      }),
    );
    
    return response.data;
  }

  async post<T>(path: string, data?: any): Promise<T> {
    const token = await this.netcupAuthService.getValidToken();
    
    const response = await this.withRetry(() =>
      this.httpService.axiosRef.post(`${this.baseUrl}${path}`, data, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    
    return response.data;
  }

  async delete<T>(path: string): Promise<T> {
    const token = await this.netcupAuthService.getValidToken();
    
    const response = await this.withRetry(() =>
      this.httpService.axiosRef.delete(`${this.baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    
    return response.data;
  }

  /**
   * Retry con backoff exponencial
   * Máximo 3 intentos, espera 1s, 2s, 4s
   */
  private async withRetry<T>(
    fn: () => Promise<T>,
    maxRetries = 3,
  ): Promise<T> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        if (attempt === maxRetries) throw error;
        
        const isRetryable = this.isRetryableError(error);
        if (!isRetryable) throw error;
        
        const delay = Math.pow(2, attempt - 1) * 1000;
        this.logger.warn(
          `Netcup API error (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms`,
        );
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  private isRetryableError(error: any): boolean {
    const status = error?.response?.status;
    return status === 429 || status === 500 || status === 502 || status === 503;
  }
}
```

## Servicios Específicos

### Servicio de Servidores

```typescript
// src/modules/netcup/netcup-servers.service.ts
@Injectable()
export class NetcupServersService {
  constructor(private readonly api: NetcupApiService) {}

  async listServers(): Promise<NetcupServer[]> {
    return this.api.get('/servers');
  }

  async getServer(serverId: number): Promise<NetcupServerDetail> {
    return this.api.get(`/servers/${serverId}`);
  }

  async getServerState(serverId: number): Promise<string> {
    const server = await this.getServer(serverId);
    return server.serverLiveInfo?.state || 'unknown';
  }

  async stopServer(serverId: number): Promise<NetcupTask> {
    return this.api.post(`/servers/${serverId}/stop`);
  }

  async startServer(serverId: number): Promise<NetcupTask> {
    return this.api.post(`/servers/${serverId}/start`);
  }

  /**
   * Espera hasta que el servidor alcance el estado deseado.
   * Polling cada 10 segundos, timeout de 5 minutos.
   */
  async waitForState(
    serverId: number,
    targetState: string,
    timeoutMs = 300000,
  ): Promise<void> {
    const pollInterval = 10000;
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      const state = await this.getServerState(serverId);
      if (state.toLowerCase() === targetState.toLowerCase()) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error(
      `Timeout esperando estado '${targetState}' del servidor ${serverId}`,
    );
  }
}
```

### Servicio de Snapshots

```typescript
// src/modules/netcup/netcup-snapshots.service.ts
@Injectable()
export class NetcupSnapshotsService {
  constructor(private readonly api: NetcupApiService) {}

  async listSnapshots(serverId: number): Promise<NetcupSnapshot[]> {
    return this.api.get(`/servers/${serverId}/snapshots`);
  }

  async getSnapshot(serverId: number, name: string): Promise<NetcupSnapshot> {
    return this.api.get(`/servers/${serverId}/snapshots/${name}`);
  }

  async dryRun(
    serverId: number,
    diskName: string,
    onlineSnapshot: boolean,
  ): Promise<DryRunResult> {
    return this.api.post(`/servers/${serverId}/snapshots/dryrun`, {
      diskName,
      onlineSnapshot,
    });
  }

  async createSnapshot(
    serverId: number,
    name: string,
    description: string,
    diskName: string,
    onlineSnapshot: boolean,
  ): Promise<CreateSnapshotResult> {
    return this.api.post(`/servers/${serverId}/snapshots`, {
      name,
      description,
      diskName,
      onlineSnapshot,
    });
  }

  async deleteSnapshot(serverId: number, name: string): Promise<void> {
    await this.api.delete(`/servers/${serverId}/snapshots/${name}`);
  }
}
```

### Servicio de Tareas

```typescript
// src/modules/netcup/netcup-tasks.service.ts
@Injectable()
export class NetcupTasksService {
  constructor(private readonly api: NetcupApiService) {}

  async getTask(uuid: string): Promise<NetcupTask> {
    return this.api.get(`/tasks/${uuid}`);
  }

  /**
   * Espera hasta que una tarea de Netcup finalice.
   * Polling cada 10 segundos, timeout de 30 minutos.
   */
  async waitForTask(
    uuid: string,
    timeoutMs = 1800000,
    onProgress?: (task: NetcupTask) => void,
  ): Promise<NetcupTask> {
    const pollInterval = 10000;
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      const task = await this.getTask(uuid);
      
      if (onProgress) onProgress(task);
      
      if (task.state === 'COMPLETED' || task.state === 'finished') {
        return task;
      }
      
      if (task.state === 'FAILED' || task.state === 'failed') {
        throw new Error(`Tarea Netcup falló: ${task.message || 'Sin detalle'}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error(`Timeout esperando tarea Netcup ${uuid}`);
  }
}
```

## Tipos TypeScript

```typescript
// src/modules/netcup/types/netcup.types.ts

export interface NetcupServer {
  id: number;
  name: string;
  nickname: string;
  hostname: string;
  disabled: boolean;
  template?: {
    name: string;
    type: string;
  };
  serverLiveInfo?: NetcupServerLiveInfo;
}

export interface NetcupServerLiveInfo {
  state: string;  // 'RUNNING', 'SHUTOFF', etc.
  cpuCount: number;
  currentServerMemoryInMiB: number;
  disks: NetcupDisk[];
  interfaces: NetcupInterface[];
}

export interface NetcupDisk {
  dev: string;       // 'vda'
  capacityInMiB: number;
  allocationInMiB: number;
}

export interface NetcupInterface {
  mac: string;
  ipv4Addresses: string[];
  ipv6Addresses: string[];
}

export interface NetcupSnapshot {
  name: string;
  description?: string;
  size: number;        // bytes
  state: string;       // 'available', 'creating', etc.
  createdAt: string;   // ISO 8601
}

export interface NetcupTask {
  id: number;
  uuid: string;
  serverId: number;
  name: string;
  state: string;       // 'PENDING', 'RUNNING', 'COMPLETED', 'FAILED'
  progress: number;    // 0-100
  message?: string;
  startedAt: string;
  finishedAt?: string;
}

export interface DryRunResult {
  canCreate: boolean;
  errors: string[];
}

export interface CreateSnapshotResult {
  name: string;
  state: string;
  task: {
    uuid: string;
    state: string;
  };
}
```

## Rate Limiting y Buenas Prácticas

1. **No sobrecargar la API de Netcup**: Máximo 1 request por segundo
2. **Polling con intervalo razonable**: 10 segundos entre checks de estado
3. **Retry con backoff exponencial**: Para errores transitorios (429, 5xx)
4. **Cache de datos estáticos**: Lista de servidores cacheada 60 segundos
5. **Timeouts generosos**: Snapshots pueden tardar hasta 30 minutos
6. **Logging de todas las llamadas**: Para debugging y auditoría

## Consideraciones UEFI

Servidores con UEFI habilitado **no permiten snapshots online**. El sistema debe:

1. Siempre hacer `dryrun` antes de crear un snapshot
2. Si el dryrun falla por UEFI, verificar que `onlineSnapshot=false` en la config
3. Si `shutdownBefore=true`, apagar el servidor antes del snapshot
4. Documentar en los logs si el servidor requiere apagado por UEFI
