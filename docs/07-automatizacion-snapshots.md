# 07 - Automatización de Snapshots

## Visión General

El motor de automatización es el corazón del sistema. Se encarga de:

1. Leer las configuraciones activas de la base de datos
2. Programar cron jobs dinámicos para cada configuración
3. Ejecutar el flujo completo de snapshot (validar → apagar → crear → encender → limpiar)
4. Monitorear tareas asíncronas de Netcup
5. Registrar logs detallados de cada paso
6. Manejar errores y recuperación automática
7. Notificar al frontend en tiempo real via Supabase

## Arquitectura del Scheduler

### Cron Jobs Dinámicos

A diferencia de un cron estático (`@Cron('0 2 * * *')`), nuestro scheduler carga las configuraciones de la BD y crea jobs dinámicos:

```typescript
// src/modules/snapshot-execution/snapshot-scheduler.service.ts
@Injectable()
export class SnapshotSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SnapshotSchedulerService.name);
  private scheduledJobs: Map<string, CronJob> = new Map();

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly prisma: PrismaService,
    private readonly executionService: SnapshotExecutionService,
  ) {}

  async onModuleInit() {
    await this.loadAndScheduleAll();
  }

  onModuleDestroy() {
    this.stopAll();
  }

  /**
   * Carga todas las configs activas y programa los cron jobs
   */
  async loadAndScheduleAll(): Promise<void> {
    const configs = await this.prisma.snapshotConfig.findMany({
      where: { enabled: true },
    });

    this.logger.log(`Cargando ${configs.length} configuraciones activas`);

    for (const config of configs) {
      this.scheduleConfig(config);
    }
  }

  /**
   * Programa un cron job para una configuración específica
   */
  scheduleConfig(config: SnapshotConfig): void {
    const jobName = `snapshot-${config.id}`;

    // Si ya existe, eliminarlo primero
    this.unscheduleConfig(config.id);

    const job = new CronJob(
      config.schedule,
      () => this.executeSnapshot(config.id),
      null,
      true,
      config.timezone,
    );

    this.scheduledJobs.set(config.id, job);
    this.schedulerRegistry.addCronJob(jobName, job);

    this.logger.log(
      `Programado: ${config.netcupServerName} (${config.schedule} ${config.timezone})`,
    );
  }

  /**
   * Desprograma un cron job
   */
  unscheduleConfig(configId: string): void {
    const jobName = `snapshot-${configId}`;
    const existing = this.scheduledJobs.get(configId);
    
    if (existing) {
      existing.stop();
      this.scheduledJobs.delete(configId);
      try {
        this.schedulerRegistry.deleteCronJob(jobName);
      } catch {}
    }
  }

  /**
   * Recarga una configuración específica (después de update)
   */
  async reloadConfig(configId: string): Promise<void> {
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id: configId },
    });

    if (config?.enabled) {
      this.scheduleConfig(config);
    } else {
      this.unscheduleConfig(configId);
    }
  }

  /**
   * Ejecuta el snapshot para una configuración
   */
  private async executeSnapshot(configId: string): Promise<void> {
    try {
      await this.executionService.execute(configId);
    } catch (error) {
      this.logger.error(
        `Error ejecutando snapshot para config ${configId}: ${error.message}`,
      );
    }
  }

  /**
   * Detiene todos los jobs
   */
  private stopAll(): void {
    for (const [id, job] of this.scheduledJobs) {
      job.stop();
    }
    this.scheduledJobs.clear();
  }

  /**
   * Retorna info de los jobs activos (para health check)
   */
  getActiveJobs(): { configId: string; nextRun: Date }[] {
    return Array.from(this.scheduledJobs.entries()).map(([id, job]) => ({
      configId: id,
      nextRun: job.nextDate().toJSDate(),
    }));
  }
}
```

## Flujo de Ejecución Completo

### Orquestador Principal

```typescript
// src/modules/snapshot-execution/snapshot-execution.service.ts
@Injectable()
export class SnapshotExecutionService {
  private readonly logger = new Logger(SnapshotExecutionService.name);
  // Lock para evitar ejecuciones simultáneas del mismo servidor
  private readonly executingServers: Set<number> = new Set();

  constructor(
    private readonly prisma: PrismaService,
    private readonly netcupServers: NetcupServersService,
    private readonly netcupSnapshots: NetcupSnapshotsService,
    private readonly netcupTasks: NetcupTasksService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async execute(configId: string): Promise<void> {
    // 1. Cargar configuración
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id: configId },
    });

    if (!config || !config.enabled) {
      this.logger.warn(`Config ${configId} no encontrada o deshabilitada`);
      return;
    }

    // 2. Verificar lock (no ejecutar si ya hay uno en curso para este servidor)
    if (this.executingServers.has(config.netcupServerId)) {
      this.logger.warn(
        `Servidor ${config.netcupServerId} ya tiene una ejecución en curso, saltando`,
      );
      return;
    }

    this.executingServers.add(config.netcupServerId);

    // 3. Crear registro de ejecución
    const snapshotName = this.generateSnapshotName(config.netcupServerId);
    const execution = await this.prisma.snapshotExecution.create({
      data: {
        configId: config.id,
        netcupServerId: config.netcupServerId,
        snapshotName,
        status: 'PENDING',
        progress: 0,
        triggeredBy: 'scheduler',
      },
    });

    try {
      await this.executeSteps(config, execution.id, snapshotName);
    } catch (error) {
      await this.handleFailure(config, execution.id, error);
    } finally {
      this.executingServers.delete(config.netcupServerId);
    }
  }

  private async executeSteps(
    config: SnapshotConfig,
    executionId: string,
    snapshotName: string,
  ): Promise<void> {
    
    // ── PASO 1: Validación ──
    await this.updateExecution(executionId, 'VALIDATING', 5);
    await this.log(executionId, 'info', 'Iniciando ejecución de snapshot automático');

    const dryRun = await this.netcupSnapshots.dryRun(
      config.netcupServerId,
      config.diskName,
      config.onlineSnapshot,
    );

    if (!dryRun.canCreate) {
      throw new Error(`Dry-run falló: ${dryRun.errors.join(', ')}`);
    }

    await this.log(executionId, 'info', 'Validación pre-snapshot exitosa', {
      dryRunErrors: dryRun.errors,
    });

    // ── PASO 2: Apagar servidor (si es necesario) ──
    let serverWasShutdown = false;

    if (config.shutdownBefore) {
      const serverState = await this.netcupServers.getServerState(
        config.netcupServerId,
      );

      if (serverState.toUpperCase() === 'RUNNING') {
        await this.updateExecution(executionId, 'SHUTTING_DOWN', 15);
        await this.log(executionId, 'info', 'Apagando servidor (shutdownBefore=true)', {
          previousState: serverState,
        });

        await this.netcupServers.stopServer(config.netcupServerId);
        
        const startWait = Date.now();
        await this.netcupServers.waitForState(
          config.netcupServerId,
          'SHUTOFF',
          300000, // 5 min timeout
        );
        
        serverWasShutdown = true;
        await this.prisma.snapshotExecution.update({
          where: { id: executionId },
          data: { serverWasShutdown: true },
        });

        await this.log(executionId, 'info', 'Servidor apagado exitosamente', {
          waitTimeMs: Date.now() - startWait,
        });
      }
    }

    // ── PASO 3: Crear snapshot ──
    await this.updateExecution(executionId, 'CREATING_SNAPSHOT', 30);
    
    const description = `Snapshot automático ${new Date().toISOString()}`;
    const result = await this.netcupSnapshots.createSnapshot(
      config.netcupServerId,
      snapshotName,
      description,
      config.diskName,
      config.onlineSnapshot,
    );

    const taskUuid = result.task.uuid;
    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: { netcupTaskUuid: taskUuid },
    });

    await this.log(executionId, 'info', 'Snapshot creado, esperando tarea de Netcup', {
      taskUuid,
      snapshotName,
    });

    // ── PASO 4: Monitorear tarea de Netcup ──
    await this.updateExecution(executionId, 'WAITING_TASK', 40);

    const startTask = Date.now();
    const completedTask = await this.netcupTasks.waitForTask(
      taskUuid,
      1800000, // 30 min timeout
      async (task) => {
        // Actualizar progreso basado en el progreso de la tarea
        const taskProgress = task.progress || 0;
        const mappedProgress = 40 + Math.round(taskProgress * 0.4); // 40-80%
        await this.updateExecution(executionId, 'WAITING_TASK', mappedProgress);
      },
    );

    await this.log(executionId, 'info', 'Tarea de Netcup completada', {
      taskState: completedTask.state,
      durationMs: Date.now() - startTask,
    });

    // ── PASO 5: Encender servidor (si fue apagado) ──
    let serverWasStarted = false;

    if (serverWasShutdown && config.startupAfter) {
      await this.updateExecution(executionId, 'STARTING_UP', 85);
      
      await this.netcupServers.startServer(config.netcupServerId);
      await this.netcupServers.waitForState(
        config.netcupServerId,
        'RUNNING',
        300000,
      );
      
      serverWasStarted = true;
      await this.prisma.snapshotExecution.update({
        where: { id: executionId },
        data: { serverWasStarted: true },
      });

      await this.log(executionId, 'info', 'Servidor encendido exitosamente');
    }

    // ── PASO 6: Limpieza de snapshots antiguos ──
    await this.updateExecution(executionId, 'CLEANING_UP', 90);
    
    const cleanedCount = await this.cleanupOldSnapshots(
      config.netcupServerId,
      config.retentionDays,
      config.maxSnapshots,
      executionId,
    );

    // ── PASO 7: Completar ──
    // Obtener tamaño del snapshot creado
    let snapshotSize: bigint | null = null;
    try {
      const snapshot = await this.netcupSnapshots.getSnapshot(
        config.netcupServerId,
        snapshotName,
      );
      snapshotSize = BigInt(snapshot.size || 0);
    } catch {}

    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: {
        status: 'COMPLETED',
        progress: 100,
        snapshotSize,
        snapshotsCleaned: cleanedCount,
        completedAt: new Date(),
      },
    });

    await this.log(executionId, 'info', 'Ejecución completada exitosamente');

    // Audit log
    await this.auditLogService.create({
      action: 'execution.completed',
      entityType: 'snapshot_execution',
      entityId: executionId,
      changes: {
        snapshotName,
        serverWasShutdown,
        serverWasStarted,
        snapshotsCleaned: cleanedCount,
      },
    });
  }

  /**
   * Limpia snapshots antiguos según la política de retención
   */
  private async cleanupOldSnapshots(
    serverId: number,
    retentionDays: number,
    maxSnapshots: number,
    executionId: string,
  ): Promise<number> {
    const snapshots = await this.netcupSnapshots.listSnapshots(serverId);
    
    // Filtrar solo snapshots automáticos (prefijo "auto-")
    const autoSnapshots = snapshots
      .filter(s => s.name.startsWith('auto-'))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const toDelete: string[] = [];
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    for (let i = 0; i < autoSnapshots.length; i++) {
      const snapshot = autoSnapshots[i];
      const isOld = new Date(snapshot.createdAt) < cutoffDate;
      const exceedsMax = i >= maxSnapshots;

      if (isOld || exceedsMax) {
        toDelete.push(snapshot.name);
      }
    }

    if (toDelete.length > 0) {
      for (const name of toDelete) {
        try {
          await this.netcupSnapshots.deleteSnapshot(serverId, name);
        } catch (error) {
          await this.log(executionId, 'warn', `Error eliminando snapshot ${name}`, {
            error: error.message,
          });
        }
      }

      await this.log(
        executionId,
        'info',
        `Limpieza: ${toDelete.length} snapshots antiguos eliminados`,
        { deleted: toDelete },
      );
    }

    return toDelete.length;
  }

  /**
   * Manejo de errores y recuperación
   */
  private async handleFailure(
    config: SnapshotConfig,
    executionId: string,
    error: Error,
  ): Promise<void> {
    this.logger.error(
      `Snapshot falló para servidor ${config.netcupServerId}: ${error.message}`,
    );

    // Registrar error
    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: {
        status: 'FAILED',
        errorMessage: error.message,
        completedAt: new Date(),
      },
    });

    await this.log(executionId, 'error', `Ejecución falló: ${error.message}`);

    // ── Recuperación: intentar encender el servidor si quedó apagado ──
    const execution = await this.prisma.snapshotExecution.findUnique({
      where: { id: executionId },
    });

    if (execution?.serverWasShutdown && !execution?.serverWasStarted) {
      await this.log(
        executionId,
        'warn',
        'Intentando recuperación: encender servidor que quedó apagado',
      );

      try {
        const state = await this.netcupServers.getServerState(
          config.netcupServerId,
        );

        if (state.toUpperCase() === 'SHUTOFF') {
          await this.netcupServers.startServer(config.netcupServerId);
          await this.netcupServers.waitForState(
            config.netcupServerId,
            'RUNNING',
            300000,
          );

          await this.prisma.snapshotExecution.update({
            where: { id: executionId },
            data: { serverWasStarted: true },
          });

          await this.log(
            executionId,
            'info',
            'Recuperación exitosa: servidor encendido',
          );
        }
      } catch (recoveryError) {
        await this.log(
          executionId,
          'error',
          `Recuperación falló: no se pudo encender el servidor. ${recoveryError.message}`,
        );
      }
    }

    // Audit log
    await this.auditLogService.create({
      action: 'execution.failed',
      entityType: 'snapshot_execution',
      entityId: executionId,
      changes: { error: error.message },
    });
  }

  // ── Helpers ──

  private generateSnapshotName(serverId: number): string {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return `auto-${serverId}-${date}`;
  }

  private async updateExecution(
    executionId: string,
    status: string,
    progress: number,
  ): Promise<void> {
    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: { status, progress },
    });
  }

  private async log(
    executionId: string,
    level: string,
    message: string,
    metadata?: any,
  ): Promise<void> {
    await this.prisma.snapshotLog.create({
      data: {
        executionId,
        level,
        message,
        metadata: metadata || undefined,
      },
    });
  }
}
```

## Diagrama de Estados de una Ejecución

```
                    ┌─────────┐
                    │ PENDING │
                    └────┬────┘
                         │
                    ┌────▼──────┐
                    │VALIDATING │──────────────┐
                    └────┬──────┘              │ (error)
                         │                     │
              ┌──────────▼──────────┐          │
              │  SHUTTING_DOWN      │──────────┤
              │  (si shutdownBefore)│          │
              └──────────┬──────────┘          │
                         │                     │
              ┌──────────▼──────────┐          │
              │ CREATING_SNAPSHOT   │──────────┤
              └──────────┬──────────┘          │
                         │                     │
              ┌──────────▼──────────┐          │
              │   WAITING_TASK      │──────────┤
              │  (polling Netcup)   │          │
              └──────────┬──────────┘          │
                         │                     │
              ┌──────────▼──────────┐          │
              │   STARTING_UP       │──────────┤
              │  (si startupAfter)  │          │
              └──────────┬──────────┘          │
                         │                     │
              ┌──────────▼──────────┐          │
              │   CLEANING_UP       │──────────┤
              └──────────┬──────────┘          │
                         │                     │
                    ┌────▼─────┐         ┌─────▼──┐
                    │COMPLETED │         │ FAILED │
                    └──────────┘         └────┬───┘
                                              │
                                     (intenta recuperar
                                      servidor si quedó
                                      apagado)
```

## Concurrencia y Locks

### Lock por Servidor

No se permite ejecutar dos snapshots simultáneos del mismo servidor. Se usa un `Set<number>` en memoria:

```typescript
private readonly executingServers: Set<number> = new Set();
```

Si el scheduler intenta ejecutar un snapshot para un servidor que ya está en proceso, se salta silenciosamente.

### Múltiples Instancias del Backend

Si se despliega en múltiples instancias, se necesita un lock distribuido. Opciones:

1. **Advisory Locks de PostgreSQL** (recomendado para MVP):
```sql
SELECT pg_try_advisory_lock(hashtext('snapshot-' || server_id::text));
```

2. **Redis Lock** (para producción escalada):
```typescript
await this.redis.set(`lock:snapshot:${serverId}`, instanceId, 'NX', 'EX', 3600);
```

## Timeouts

| Operación | Timeout | Justificación |
|-----------|---------|---------------|
| Apagar servidor | 5 min | Servidores grandes pueden tardar |
| Crear snapshot (tarea Netcup) | 30 min | Discos grandes tardan mucho |
| Encender servidor | 5 min | Similar a apagar |
| Polling interval | 10 seg | Balance entre responsividad y carga |
| Ejecución total máxima | 45 min | Suma de todos los pasos |

## Nomenclatura de Snapshots

Formato: `auto-{serverId}-{YYYY-MM-DD}`

Ejemplo: `auto-831117-2026-02-11`

- Prefijo `auto-` permite distinguir snapshots automáticos de manuales
- La limpieza solo afecta snapshots con prefijo `auto-`
- Si se ejecuta más de una vez al día, el segundo intento fallará por nombre duplicado (protección natural)

## Política de Retención

La limpieza se ejecuta después de cada snapshot exitoso. Criterios:

1. **Por antigüedad**: Eliminar snapshots `auto-*` más viejos que `retentionDays`
2. **Por cantidad**: Mantener máximo `maxSnapshots` snapshots `auto-*`
3. **Prioridad**: Se eliminan los más antiguos primero
4. **Solo automáticos**: Snapshots manuales (sin prefijo `auto-`) nunca se tocan

## Monitoreo y Observabilidad

### Logs Estructurados

Cada paso del proceso genera un `SnapshotLog` con:
- **level**: info, warn, error, debug
- **message**: Descripción legible
- **metadata**: JSON con datos adicionales (tiempos, IDs, errores)

### Health Check del Scheduler

```json
{
  "scheduler": {
    "status": "up",
    "activeJobs": 3,
    "jobs": [
      { "configId": "uuid-1", "serverName": "NUBE11", "nextRun": "2026-02-12T06:00:00Z" },
      { "configId": "uuid-2", "serverName": "NUBE4", "nextRun": "2026-02-17T07:00:00Z" }
    ]
  }
}
```
