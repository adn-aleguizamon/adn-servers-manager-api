tenemos que rediseñar el sistema de gestion de servidores de ADN.
este proyecto consistia en integrarlo con la api de netcup pero teniamos un mal enfoque. netcup ya tiene una interfaz grafica para gestionar los servidores. Lo que no tiene es la forma de crear los snapshots de manera automatica.
Ahi es donde esta la necesida qeu debemos cubrir. Debemos apoyados en la api de netcup construir un sistema de creacion de snapshots automatico que se ejecute cada cierto tiempo.

Aca te dejo un analisis que se hizo de la situacion:

## Configuración de Snapshots Automáticos con Netcup API

Entiendo el cambio de enfoque. Dado que el panel SCP ya maneja los snapshots manuales, el objetivo ahora es **automatizar el proceso** para ejecutar snapshots nocturnos de forma segura, considerando las restricciones de Netcup (UEFI, estado del servidor, etc.). Aquí te explico cómo lograr esto paso a paso.

### Arquitectura para Automatización

#### 1. **Sistema de Programación**
Usaremos un **scheduler** integrado en NestJS para ejecutar tareas periódicas:

```typescript
// En app.module.ts
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    // ... otros imports
  ],
})
export class AppModule {}
```

#### 2. **Servicio de Snapshots Automáticos**
Crear un servicio dedicado que maneje la lógica:

```typescript
@Injectable()
export class SnapshotAutomationService {
  // Configuración por servidor
  private readonly serverConfigs = {
    [serverId]: {
      schedule: '0 2 * * *', // 2 AM diariamente
      diskName: 'vda',
      onlineSnapshot: false, // Para Windows/UEFI
      shutdownBefore: true, // Apagar antes del snapshot
      startupAfter: true, // Encender después
    }
  };
}
```

### Configuraciones Necesarias

#### 1. **Configuración por Servidor**
Cada servidor necesita una configuración específica:

```json
{
  "serverId": 123,
  "schedule": "0 2 * * *",
  "diskName": "vda",
  "onlineSnapshot": false,
  "shutdownBefore": true,
  "startupAfter": true,
  "retentionDays": 30,
  "maxSnapshots": 10,
  "notificationEnabled": true
}
```

#### 2. **Diferencias Linux vs Windows**
- **Linux (generalmente)**: Puede usar `onlineSnapshot: true` si no tiene UEFI
- **Windows con UEFI**: Debe usar `onlineSnapshot: false` y apagar el servidor antes

#### 3. **Validaciones Pre-Snapshot**
Antes de cada snapshot automático:

```typescript
async validateBeforeSnapshot(serverId: number): Promise<ValidationResult> {
  // 1. Verificar estado del servidor
  const server = await this.serversService.findById(serverId);
  if (server.state === 'running' && this.needsShutdown(server)) {
    return { valid: false, reason: 'Server must be shut down' };
  }

  // 2. Dry-run con Netcup API
  const dryRunResult = await this.netcupApi.post(`/servers/${serverId}/snapshots:dryrun`, {
    diskName: 'vda',
    onlineSnapshot: this.canDoOnlineSnapshot(server)
  });

  if (dryRunResult.length > 0) {
    return { valid: false, reasons: dryRunResult };
  }

  // 3. Verificar espacio disponible
  const storageCheck = await this.checkStorageLimits(serverId);
  if (!storageCheck.hasSpace) {
    return { valid: false, reason: 'Insufficient storage space' };
  }

  return { valid: true };
}
```

### Flujo del Proceso Automático

#### 1. **Ejecución Nocturna**
```typescript
@Cron('0 2 * * *') // 2 AM diariamente
async executeNightlySnapshots() {
  const servers = await this.getServersForSnapshot();
  
  for (const server of servers) {
    try {
      await this.processServerSnapshot(server.id);
    } catch (error) {
      await this.handleSnapshotFailure(server.id, error);
    }
  }
}
```

#### 2. **Proceso por Servidor**
```typescript
async processServerSnapshot(serverId: number) {
  // 1. Validación previa
  const validation = await this.validateBeforeSnapshot(serverId);
  if (!validation.valid) {
    throw new Error(`Validation failed: ${validation.reason}`);
  }

  // 2. Apagar servidor si necesario
  if (this.needsShutdown(serverId)) {
    await this.shutdownServer(serverId);
    await this.waitForShutdown(serverId); // Esperar hasta que esté apagado
  }

  // 3. Generar nombre único del snapshot
  const snapshotName = `auto-${serverId}-${new Date().toISOString().split('T')[0]}`;

  // 4. Crear snapshot
  const task = await this.netcupApi.post(`/servers/${serverId}/snapshots`, {
    name: snapshotName,
    description: `Automatic snapshot ${new Date().toISOString()}`,
    diskName: 'vda',
    onlineSnapshot: false
  });

  // 5. Monitorear tarea
  await this.monitorSnapshotTask(task.uuid, serverId);

  // 6. Encender servidor si fue apagado
  if (this.wasShutdown) {
    await this.startupServer(serverId);
  }

  // 7. Limpieza de snapshots antiguos
  await this.cleanupOldSnapshots(serverId);
}
```

#### 3. **Monitoreo de Tareas**
```typescript
async monitorSnapshotTask(taskUuid: string, serverId: number) {
  const maxWaitTime = 30 * 60 * 1000; // 30 minutos
  const pollInterval = 10 * 1000; // 10 segundos

  for (let elapsed = 0; elapsed < maxWaitTime; elapsed += pollInterval) {
    const task = await this.netcupApi.get(`/tasks/${taskUuid}`);
    
    if (task.state === 'finished') {
      await this.logSuccess(serverId, task);
      return;
    }
    
    if (task.state === 'failed') {
      throw new Error(`Snapshot task failed: ${task.message}`);
    }

    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  throw new Error('Snapshot task timed out');
}
```

### Manejo de Errores y Seguridad

#### 1. **Recuperación de Errores**
```typescript
async handleSnapshotFailure(serverId: number, error: Error) {
  // 1. Log detallado
  await this.auditLog.create({
    action: 'snapshot.automatic.failed',
    entityType: 'server',
    entityId: serverId,
    metadata: { error: error.message }
  });

  // 2. Notificación
  if (this.notificationsEnabled) {
    await this.notificationService.sendAlert({
      title: 'Snapshot Automático Fallido',
      message: `Servidor ${serverId}: ${error.message}`,
      severity: 'high'
    });
  }

  // 3. Intentar recuperación
  const server = await this.serversService.findById(serverId);
  if (server.state === 'shutoff' && this.wasShutdown) {
    // Si quedó apagado, intentar encenderlo
    try {
      await this.startupServer(serverId);
      await this.logRecovery(serverId);
    } catch (recoveryError) {
      await this.notificationService.sendAlert({
        title: 'Error de Recuperación',
        message: `No se pudo encender el servidor ${serverId}`,
        severity: 'critical'
      });
    }
  }
}
```

#### 2. **Limpieza Automática**
```typescript
async cleanupOldSnapshots(serverId: number) {
  const snapshots = await this.netcupApi.get(`/servers/${serverId}/snapshots`);
  const config = this.serverConfigs[serverId];
  
  // Eliminar snapshots antiguos
  const oldSnapshots = snapshots
    .filter(s => this.isOlderThan(s.createdAt, config.retentionDays))
    .slice(0, -config.maxSnapshots); // Mantener los más recientes

  for (const snapshot of oldSnapshots) {
    await this.netcupApi.delete(`/servers/${serverId}/snapshots/${snapshot.name}`);
  }
}
```

### Configuraciones Adicionales

#### 1. **Variables de Entorno**
```env
SNAPSHOT_AUTOMATION_ENABLED=true
SNAPSHOT_MAX_CONCURRENT=3  # Máximo servidores simultáneos
SNAPSHOT_TIMEOUT_MINUTES=30
SNAPSHOT_NOTIFICATION_EMAIL=admin@company.com
```

#### 2. **Base de Datos**
Nueva tabla para configuración de snapshots:

```prisma
model SnapshotConfig {
  id          Int      @id @default(autoincrement())
  serverId    Int      @unique
  schedule    String   // Cron expression
  diskName    String   @default("vda")
  onlineSnapshot Boolean @default(false)
  shutdownBefore Boolean @default(true)
  startupAfter  Boolean @default(true)
  retentionDays Int     @default(30)
  maxSnapshots Int      @default(10)
  enabled     Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  server      Server   @relation(fields: [serverId], references: [id])
}
```

#### 3. **Monitoreo y Alertas**
- **Dashboard**: Endpoint para ver estado de snapshots automáticos
- **Logs**: Todos los eventos en `audit_logs`
- **Notificaciones**: Email/SMS cuando falla
- **Métricas**: Tasa de éxito, tiempo promedio, etc.

### Consideraciones de Seguridad

1. **Bloqueo de Servidores**: Evitar snapshots simultáneos del mismo servidor
2. **Rate Limiting**: No sobrecargar la API de Netcup
3. **Fallback**: Si falla, no dejar servidores apagados
4. **Auditoría**: Todo registrado para compliance

Esta configuración permite automatizar completamente los snapshots de manera segura, con manejo robusto de errores y recuperación automática. ¿Te gustaría que implemente alguna parte específica de esto?



enttonces necesito que como arquitecto e ingeniero de software senior hagas el analisis, diseño y planificacion de este proyecto con el nuevo enfoque. el anterior no lo vamos a tener en cuenta. vamos a comenzar de cero.

Te doy varios lineamientos:
- Debes crear todos los archvos necesarios aca docs-new
- Debes crear la arquitectura de front y back, base de datos y toda la info necesaria para que una IA de desarrollo lo tome para programarlo.
- El proyecto debe cumplir con los estandares de buena codificacion, patrones de diseño, escalabilidad, mantenibilidad, etc.
- Revisa el archivo docs-new/API_ENDPOINTS.md porque ahi esta la documentacion de todos los endpoints que ofrece netcup. esto para que no te equivoques al momento de planificar.
- Vamos a usar supabase. El backend en nest se conectara directamente a la bd postgree de supabase. El frontend usara la funcionalidad de tiempo real queviene con supabase para tener en tiempo real el estado de los snapshots. No vamos a usar la autenticacion con supabase, ni en esta base de datos vamos a tener datos de usuarios.
- La autenticacion la vamos a hacer con el sso de ADN. Con el MCP de github debes conectarte a estos repositorios https://github.com/adn-software/adn-sso-api y https://github.com/adn-software/adn-sso-frontend para entender como funciona la autenticacion para sistemas que son de la misma empresa adn que deben compartir un inicio de sesion unico y poder implementarla en nuestro proyecto. Debes revisar codigo e issued cerrados para que puedas entender bien.
- El layout del sistema debe ser el mismo que usa el sso. la misma estetica, colores, tipografia, etc.
- en el sidebar solo va a tener una opcion que es "Netcup Snapshots". esta pantalla me debe permitir ver los snapshots que estan en curso y los que ya estan hechos. no me debe permitir hacer un snapshot manual porque eso ya lo tengo en la interfaz de netcup. pero si debo tener aparte del listado de snapshots una parte para agregar nuevos servidores para la generacion automatica de snapshots, donde me pedira que seleccione un servidor de netcup y un form para cargar la config necesaria para que se ejecute una tarea programada que realice el snapshot. esto permitira por ejemplo poder pausar o reanudar la generacion automatica de snapshots.  Referente al snapshot si debo poder ver toda la info posible que me aporte la api y que aporte lo que nosotros podamos guardar del proceso. 
- En la base de datos solo debemos tener las tablas necesarias para almacenar la info que no podemos obtener o guardar en netcup.  es decir, todo lo que necesitemos obtener de netcup lo haremos siempre directamente con su api, no vamos a estar guardando po ejemplo informacion de servidores porque la api de ellos nos da esa info. Si me imagino que debemos en las tablas que creemos tener una referencia al servidor de netcup.
- es muy importante que en nuestra bd se duarden logs de todas las acciones importantes que se vayan realizando en el sistema por el usuario (por ejemplo crear, modificar, eliminar una configuracion de servidor para generar snapshots automaticos), asi como tambien todo lo que se pueda ir guardando en logs de cada proceso de snapshot.
- la interfaz de usuario debe estar perfectamente optimizada para mobile y desktop.
- el stack tecnologico debe ser:
  - frontend: nextjs + typescript + tailwindcss + shadcn/ui
  - backend: nestjs + typescript + postgresql
  - base de datos: supabase