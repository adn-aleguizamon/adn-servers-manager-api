import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NetcupServersService } from '../netcup/netcup-servers.service';
import { NetcupTasksService } from '../netcup/netcup-tasks.service';
import { NetcupTask } from '../netcup/types/netcup.types';
import { Prisma } from '@prisma/client';

@Injectable()
export class SnapshotMonitorService {
  private readonly logger = new Logger(SnapshotMonitorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly netcupServers: NetcupServersService,
    private readonly netcupTasks: NetcupTasksService,
  ) {}

  async monitorSnapshotCreation(
    executionId: string,
    taskUuid: string,
  ): Promise<NetcupTask> {
    const startTime = Date.now();

    this.logger.log(
      `Iniciando monitoreo de creación de snapshot. Task UUID: ${taskUuid}`,
    );

    const completedTask = await this.netcupTasks.waitForTask(
      taskUuid,
      1800000,
      (task) => {
        const taskProgress = task.progress || 0;
        const mappedProgress = 40 + Math.round(taskProgress * 0.4);

        void this.updateProgress(executionId, mappedProgress);

        void this.log(executionId, 'debug', 'Tarea Netcup en progreso', {
          taskUuid,
          taskState: task.state,
          taskProgress,
          elapsedMs: Date.now() - startTime,
        });
      },
    );

    const durationMs = Date.now() - startTime;

    await this.log(executionId, 'info', 'Tarea de Netcup completada', {
      taskState: completedTask.state,
      durationMs,
    });

    this.logger.log(
      `Monitoreo de snapshot completado en ${(durationMs / 1000).toFixed(2)}s`,
    );

    return completedTask;
  }

  async monitorServerShutdown(
    executionId: string,
    serverId: number,
  ): Promise<void> {
    const startTime = Date.now();

    this.logger.log(`Monitoreando apagado del servidor ${serverId}`);

    await this.updateProgress(executionId, 15);

    await this.netcupServers.waitForState(serverId, 'SHUTOFF', 300000);

    const waitTimeMs = Date.now() - startTime;

    await this.updateProgress(executionId, 25);

    await this.log(executionId, 'info', 'Servidor apagado exitosamente', {
      serverId,
      waitTimeMs,
    });

    this.logger.log(
      `Servidor ${serverId} apagado en ${(waitTimeMs / 1000).toFixed(2)}s`,
    );
  }

  async monitorServerStartup(
    executionId: string,
    serverId: number,
  ): Promise<void> {
    const startTime = Date.now();

    this.logger.log(`Monitoreando encendido del servidor ${serverId}`);

    await this.updateProgress(executionId, 85);

    await this.netcupServers.waitForState(serverId, 'RUNNING', 300000);

    const waitTimeMs = Date.now() - startTime;

    await this.updateProgress(executionId, 90);

    await this.log(executionId, 'info', 'Servidor encendido exitosamente', {
      serverId,
      waitTimeMs,
    });

    this.logger.log(
      `Servidor ${serverId} encendido en ${(waitTimeMs / 1000).toFixed(2)}s`,
    );
  }

  private async updateProgress(
    executionId: string,
    progress: number,
  ): Promise<void> {
    await this.prisma.snapshotExecution.update({
      where: { id: executionId },
      data: { progress },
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
}
