import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NetcupServersService } from '../netcup/netcup-servers.service';
import { NetcupSnapshotsService } from '../netcup/netcup-snapshots.service';
import { NetcupTasksService } from '../netcup/netcup-tasks.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SnapshotMonitorService } from './snapshot-monitor.service';
import { SnapshotConfig, Prisma } from '@prisma/client';

@Injectable()
export class SnapshotExecutionService implements OnModuleInit {
  private readonly logger = new Logger(SnapshotExecutionService.name);
  private readonly executingServers: Set<number> = new Set();

  constructor(
    private readonly prisma: PrismaService,
    private readonly netcupServers: NetcupServersService,
    private readonly netcupSnapshots: NetcupSnapshotsService,
    private readonly netcupTasks: NetcupTasksService,
    private readonly auditLogService: AuditLogService,
    private readonly monitorService: SnapshotMonitorService,
  ) {}

  async onModuleInit() {
    await this.cleanupOrphanedExecutions();
  }

  async execute(configId: string): Promise<void> {
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id: configId },
    });

    if (!config || !config.enabled) {
      this.logger.warn(`Config ${configId} no encontrada o deshabilitada`);
      return;
    }

    if (this.executingServers.has(config.netcupServerId)) {
      this.logger.warn(
        `Servidor ${config.netcupServerId} (${config.netcupServerName}) ya tiene una ejecución en curso, saltando`,
      );
      return;
    }

    const hasActive = await this.hasActiveExecution(config.netcupServerId);
    if (hasActive) {
      this.logger.warn(
        `Servidor ${config.netcupServerId} (${config.netcupServerName}) tiene una ejecución activa en BD, saltando`,
      );
      return;
    }

    const lockAcquired = await this.acquireLock(config.netcupServerId);
    if (!lockAcquired) {
      this.logger.warn(
        `Lock no adquirido para servidor ${config.netcupServerId} (${config.netcupServerName}), saltando`,
      );
      return;
    }

    this.executingServers.add(config.netcupServerId);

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
      await this.handleFailure(
        config,
        execution.id,
        error instanceof Error ? error : new Error(String(error)),
      );
    } finally {
      this.executingServers.delete(config.netcupServerId);
      await this.releaseLock(config.netcupServerId);
    }
  }

  private async executeSteps(
    config: SnapshotConfig,
    executionId: string,
    snapshotName: string,
  ): Promise<void> {
    await this.updateExecution(executionId, 'VALIDATING', 5);
    await this.log(
      executionId,
      'info',
      'Iniciando ejecución de snapshot automático',
    );

    const dryRun = await this.netcupSnapshots.dryRun(
      config.netcupServerId,
      config.diskName,
      config.onlineSnapshot,
    );

    if (dryRun.errors.length > 0) {
      throw new Error(`Dry-run falló: ${JSON.stringify(dryRun.errors)}`);
    }

    await this.log(executionId, 'info', 'Validación pre-snapshot exitosa', {
      dryRunErrors: dryRun.errors,
    });

    let serverWasShutdown = false;

    if (config.shutdownBefore) {
      const serverState = await this.netcupServers.getServerState(
        config.netcupServerId,
      );

      if (serverState.toUpperCase() === 'RUNNING') {
        await this.updateExecution(executionId, 'SHUTTING_DOWN', 15);
        await this.log(
          executionId,
          'info',
          'Apagando servidor (shutdownBefore=true)',
          {
            previousState: serverState,
          },
        );

        await this.netcupServers.stopServer(config.netcupServerId);

        await this.monitorService.monitorServerShutdown(
          executionId,
          config.netcupServerId,
        );

        serverWasShutdown = true;
        await this.prisma.snapshotExecution.update({
          where: { id: executionId },
          data: { serverWasShutdown: true },
        });

        await this.log(
          executionId,
          'debug',
          'Esperando 5s para que Netcup complete operaciones internas',
        );
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }

    await this.updateExecution(executionId, 'CREATING_SNAPSHOT', 30);

    const description = `Snapshot automático ${new Date().toISOString()}`;
    const task = await this.netcupSnapshots.createSnapshot(
      config.netcupServerId,
      snapshotName,
      description,
      config.diskName,
      config.onlineSnapshot,
    );

    const taskUuid = task.uuid;
    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: { netcupTaskUuid: taskUuid },
    });

    await this.log(
      executionId,
      'info',
      'Snapshot creado, esperando tarea de Netcup',
      {
        taskUuid,
        snapshotName,
      },
    );

    await this.updateExecution(executionId, 'WAITING_TASK', 40);

    await this.monitorService.monitorSnapshotCreation(executionId, taskUuid);

    let serverWasStarted = false;

    if (serverWasShutdown && config.startupAfter) {
      await this.updateExecution(executionId, 'STARTING_UP', 85);

      await this.netcupServers.startServer(config.netcupServerId);

      await this.monitorService.monitorServerStartup(
        executionId,
        config.netcupServerId,
      );

      serverWasStarted = true;
      await this.prisma.snapshotExecution.update({
        where: { id: executionId },
        data: { serverWasStarted: true },
      });
    }

    await this.updateExecution(executionId, 'CLEANING_UP', 90);

    const cleanedCount = await this.cleanupOldSnapshots(
      config.netcupServerId,
      config.retentionDays,
      config.maxSnapshots,
      executionId,
    );

    let snapshotSize: bigint | null = null;
    try {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      const snapshot = await this.netcupSnapshots.getSnapshot(
        config.netcupServerId,
        snapshotName,
      );
      snapshotSize = BigInt(snapshot.size || 0);
    } catch (error) {
      this.logger.warn(
        `No se pudo obtener el tamaño del snapshot ${snapshotName}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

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

  private async cleanupOldSnapshots(
    serverId: number,
    retentionDays: number,
    maxSnapshots: number,
    executionId: string,
  ): Promise<number> {
    const snapshots = await this.netcupSnapshots.listSnapshots(serverId);

    const autoSnapshots = snapshots
      .filter((s) => s.name.startsWith('auto-'))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

    const toDelete: string[] = [];
    const cutoffDate = new Date(
      Date.now() - retentionDays * 24 * 60 * 60 * 1000,
    );

    for (let i = 0; i < autoSnapshots.length; i++) {
      const snapshot = autoSnapshots[i];
      const isOld = new Date(snapshot.createdAt) < cutoffDate;
      const exceedsMax = i >= maxSnapshots;

      if (isOld || exceedsMax) {
        toDelete.push(snapshot.name);
      }
    }

    if (toDelete.length > 0) {
      let deletedCount = 0;
      for (const name of toDelete) {
        try {
          await this.netcupSnapshots.deleteSnapshot(serverId, name);
          deletedCount++;
          await this.log(executionId, 'debug', `Snapshot eliminado: ${name}`);
          await new Promise((resolve) => setTimeout(resolve, 2000));
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          await this.log(
            executionId,
            'warn',
            `Error eliminando snapshot ${name}: ${errorMessage}`,
            {
              snapshotName: name,
              error: errorMessage,
            },
          );
        }
      }

      await this.log(
        executionId,
        'info',
        `Limpieza: ${deletedCount} snapshots antiguos eliminados`,
        { deleted: toDelete.slice(0, deletedCount) },
      );

      return deletedCount;
    } else {
      await this.log(
        executionId,
        'debug',
        'Limpieza: no hay snapshots para eliminar',
      );
      return 0;
    }
  }

  private async handleFailure(
    config: SnapshotConfig,
    executionId: string,
    error: Error,
  ): Promise<void> {
    this.logger.error(
      `Snapshot falló para servidor ${config.netcupServerId}: ${error.message}`,
    );

    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: {
        status: 'FAILED',
        errorMessage: error.message,
        completedAt: new Date(),
      },
    });

    await this.log(executionId, 'error', `Ejecución falló: ${error.message}`, {
      errorType: error.constructor.name,
      errorMessage: error.message,
      serverId: config.netcupServerId,
      serverName: config.netcupServerName,
      stackTrace: error.stack?.split('\n').slice(0, 5),
    });

    await this.attemptServerRecovery(config, executionId);

    await this.auditLogService.create({
      action: 'execution.failed',
      entityType: 'snapshot_execution',
      entityId: executionId,
      changes: { error: error.message, serverId: config.netcupServerId },
    });
  }

  private async attemptServerRecovery(
    config: SnapshotConfig,
    executionId: string,
  ): Promise<void> {
    const execution = await this.prisma.snapshotExecution.findUnique({
      where: { id: executionId },
    });

    if (!execution?.serverWasShutdown || execution?.serverWasStarted) {
      return;
    }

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
      } else {
        await this.log(
          executionId,
          'info',
          `Servidor ya está en estado ${state}, no requiere recuperación`,
        );
      }
    } catch (recoveryError) {
      const recoveryErrorMessage =
        recoveryError instanceof Error
          ? recoveryError.message
          : String(recoveryError);

      await this.log(
        executionId,
        'error',
        `CRÍTICO: Recuperación falló. Servidor ${config.netcupServerId} puede estar apagado. Error: ${recoveryErrorMessage}`,
      );

      this.logger.error(
        `CRITICAL: Server ${config.netcupServerId} (${config.netcupServerName}) may be DOWN after failed recovery`,
      );
    }
  }

  private generateSnapshotName(serverId: number): string {
    const timestamp = new Date()
      .toISOString()
      .replace(/[-:.TZ]/g, '')
      .slice(0, 14);
    return `auto${serverId}${timestamp}`;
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
    metadata?: Prisma.InputJsonValue,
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

  private async acquireLock(serverId: number): Promise<boolean> {
    try {
      const lockKey = this.hashServerId(serverId);
      const result = await this.prisma.$queryRaw<
        [{ pg_try_advisory_lock: boolean }]
      >`
        SELECT pg_try_advisory_lock(${lockKey})
      `;
      return result[0].pg_try_advisory_lock;
    } catch (error) {
      this.logger.error(
        `Error adquiriendo lock para servidor ${serverId}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }

  private async releaseLock(serverId: number): Promise<void> {
    try {
      const lockKey = this.hashServerId(serverId);
      await this.prisma.$queryRaw`
        SELECT pg_advisory_unlock(${lockKey})
      `;
    } catch (error) {
      this.logger.error(
        `Error liberando lock para servidor ${serverId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private hashServerId(serverId: number): number {
    return serverId + 1000000;
  }

  private async hasActiveExecution(serverId: number): Promise<boolean> {
    const active = await this.prisma.snapshotExecution.findFirst({
      where: {
        netcupServerId: serverId,
        status: {
          in: [
            'PENDING',
            'VALIDATING',
            'SHUTTING_DOWN',
            'CREATING_SNAPSHOT',
            'WAITING_TASK',
            'STARTING_UP',
            'CLEANING_UP',
          ],
        },
      },
    });
    return !!active;
  }

  private async cleanupOrphanedExecutions(): Promise<void> {
    const orphaned = await this.prisma.snapshotExecution.updateMany({
      where: {
        status: {
          in: [
            'PENDING',
            'VALIDATING',
            'SHUTTING_DOWN',
            'CREATING_SNAPSHOT',
            'WAITING_TASK',
            'STARTING_UP',
            'CLEANING_UP',
          ],
        },
      },
      data: {
        status: 'FAILED',
        errorMessage: 'Ejecución interrumpida por reinicio del sistema',
        completedAt: new Date(),
      },
    });

    if (orphaned.count > 0) {
      this.logger.warn(
        `${orphaned.count} ejecuciones huérfanas marcadas como FAILED`,
      );
    }
  }

  async findAll(query: {
    page?: number;
    limit?: number;
    configId?: string;
    netcupServerId?: number;
    status?: string;
    from?: string;
    to?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 20, 100);

    const where: Prisma.SnapshotExecutionWhereInput = {};

    if (query.configId) {
      where.configId = query.configId;
    }

    if (query.netcupServerId) {
      where.netcupServerId = query.netcupServerId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.from || query.to) {
      where.startedAt = {};
      if (query.from) {
        where.startedAt.gte = new Date(query.from);
      }
      if (query.to) {
        where.startedAt.lte = new Date(query.to);
      }
    }

    const validSortFields = [
      'startedAt',
      'completedAt',
      'status',
      'progress',
      'snapshotName',
      'netcupServerId',
    ];
    const sortBy = validSortFields.includes(query.sortBy || '')
      ? query.sortBy
      : 'startedAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [data, total] = await Promise.all([
      this.prisma.snapshotExecution.findMany({
        where,
        select: {
          id: true,
          configId: true,
          netcupServerId: true,
          snapshotName: true,
          status: true,
          progress: true,
          serverWasShutdown: true,
          serverWasStarted: true,
          snapshotsCleaned: true,
          snapshotSize: true,
          startedAt: true,
          completedAt: true,
          triggeredBy: true,
          config: {
            select: {
              netcupServerName: true,
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.snapshotExecution.count({ where }),
    ]);

    const transformedData = data.map((execution) => ({
      id: execution.id,
      configId: execution.configId,
      netcupServerId: execution.netcupServerId,
      serverName: execution.config.netcupServerName,
      snapshotName: execution.snapshotName,
      status: execution.status,
      progress: execution.progress,
      serverWasShutdown: execution.serverWasShutdown,
      serverWasStarted: execution.serverWasStarted,
      snapshotsCleaned: execution.snapshotsCleaned,
      snapshotSize: execution.snapshotSize?.toString(),
      startedAt: execution.startedAt,
      completedAt: execution.completedAt,
      triggeredBy: execution.triggeredBy,
    }));

    const totalPages = Math.ceil(total / limit);

    return {
      data: transformedData,
      meta: {
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
    };
  }

  async findOne(id: string) {
    const execution = await this.prisma.snapshotExecution.findUnique({
      where: { id },
      select: {
        id: true,
        configId: true,
        netcupServerId: true,
        snapshotName: true,
        netcupTaskUuid: true,
        status: true,
        progress: true,
        errorMessage: true,
        snapshotSize: true,
        serverWasShutdown: true,
        serverWasStarted: true,
        snapshotsCleaned: true,
        startedAt: true,
        completedAt: true,
        triggeredBy: true,
        config: {
          select: {
            netcupServerName: true,
          },
        },
        logs: {
          orderBy: {
            createdAt: 'asc',
          },
          take: 200,
          select: {
            id: true,
            level: true,
            message: true,
            metadata: true,
            createdAt: true,
          },
        },
      },
    });

    if (!execution) {
      return null;
    }

    return {
      id: execution.id,
      configId: execution.configId,
      netcupServerId: execution.netcupServerId,
      serverName: execution.config.netcupServerName,
      snapshotName: execution.snapshotName,
      netcupTaskUuid: execution.netcupTaskUuid,
      status: execution.status,
      progress: execution.progress,
      errorMessage: execution.errorMessage,
      snapshotSize: execution.snapshotSize?.toString(),
      serverWasShutdown: execution.serverWasShutdown,
      serverWasStarted: execution.serverWasStarted,
      snapshotsCleaned: execution.snapshotsCleaned,
      startedAt: execution.startedAt,
      completedAt: execution.completedAt,
      triggeredBy: execution.triggeredBy,
      logs: execution.logs,
    };
  }

  async findActive() {
    const activeStatuses = [
      'PENDING',
      'VALIDATING',
      'SHUTTING_DOWN',
      'CREATING_SNAPSHOT',
      'WAITING_TASK',
      'STARTING_UP',
      'CLEANING_UP',
    ];

    const active = await this.prisma.snapshotExecution.findMany({
      where: {
        status: {
          in: activeStatuses,
        },
      },
      select: {
        id: true,
        netcupServerId: true,
        status: true,
        progress: true,
        startedAt: true,
        config: {
          select: {
            netcupServerName: true,
          },
        },
      },
      orderBy: {
        startedAt: 'desc',
      },
    });

    return {
      data: active.map((execution) => ({
        id: execution.id,
        netcupServerId: execution.netcupServerId,
        serverName: execution.config.netcupServerName,
        status: execution.status,
        progress: execution.progress,
        startedAt: execution.startedAt,
      })),
    };
  }
}
