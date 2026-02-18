import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { PrismaService } from '../../database/prisma.service';
import { SnapshotConfig } from '@prisma/client';
import { SnapshotExecutionService } from './snapshot-execution.service';

interface ActiveJobInfo {
  configId: string;
  serverName: string;
  nextRun: Date;
}

@Injectable()
export class SnapshotSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SnapshotSchedulerService.name);
  private scheduledJobs: Map<string, CronJob> = new Map();

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => SnapshotExecutionService))
    private readonly executionService: SnapshotExecutionService,
  ) {}

  async onModuleInit() {
    const automationEnabled = this.configService.get<boolean>(
      'netcup.automationEnabled',
      true,
    );

    if (!automationEnabled) {
      this.logger.warn(
        'Snapshot automation is DISABLED (SNAPSHOT_AUTOMATION_ENABLED=false)',
      );
      return;
    }

    this.logger.log('Snapshot automation is ENABLED, loading configurations');
    await this.loadAndScheduleAll();
  }

  onModuleDestroy() {
    this.logger.log('Stopping all scheduled jobs');
    this.stopAll();
  }

  async loadAndScheduleAll(): Promise<void> {
    const configs = await this.prisma.snapshotConfig.findMany({
      where: { enabled: true },
    });

    this.logger.log(`Cargando ${configs.length} configuraciones activas`);

    for (const config of configs) {
      this.scheduleConfig(config);
    }

    if (configs.length === 0) {
      this.logger.log('No hay configuraciones activas para programar');
    }
  }

  scheduleConfig(config: SnapshotConfig): void {
    const jobName = `snapshot-${config.id}`;

    this.unscheduleConfig(config.id);

    try {
      const job = new CronJob(
        config.schedule,
        () => void this.executeSnapshot(config.id),
        null,
        true,
        config.timezone,
      );

      this.scheduledJobs.set(config.id, job);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      this.schedulerRegistry.addCronJob(jobName, job as any);

      const nextRun = job.nextDate().toJSDate();
      this.logger.log(
        `Programado: ${config.netcupServerName} (${config.schedule} ${config.timezone}) - Próxima ejecución: ${nextRun.toISOString()}`,
      );
    } catch (err) {
      this.logger.error(
        `Error programando config ${config.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  unscheduleConfig(configId: string): void {
    const jobName = `snapshot-${configId}`;
    const existing = this.scheduledJobs.get(configId);

    if (existing) {
      existing.stop();
      this.scheduledJobs.delete(configId);

      try {
        this.schedulerRegistry.deleteCronJob(jobName);
        this.logger.log(`Desprogramado: config ${configId}`);
      } catch {
        this.logger.debug(
          `Job ${jobName} no estaba en el registry (ya fue eliminado)`,
        );
      }
    }
  }

  async reloadConfig(configId: string): Promise<void> {
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id: configId },
    });

    if (config?.enabled) {
      this.logger.log(`Recargando configuración activa: ${configId}`);
      void this.scheduleConfig(config);
    } else {
      this.logger.log(
        `Desprogramando configuración deshabilitada: ${configId}`,
      );
      void this.unscheduleConfig(configId);
    }
  }

  getActiveJobs(): ActiveJobInfo[] {
    const jobs: ActiveJobInfo[] = [];

    for (const [configId, job] of this.scheduledJobs.entries()) {
      try {
        const nextRun = job.nextDate().toJSDate();
        jobs.push({
          configId,
          serverName: 'Unknown',
          nextRun,
        });
      } catch {
        this.logger.warn(
          `Error obteniendo próxima ejecución para config ${configId}`,
        );
      }
    }

    return jobs;
  }

  private executeSnapshot(configId: string): void {
    this.logger.log(`Ejecutando snapshot para config ${configId}`);

    try {
      this.executionService.execute(configId);
    } catch (err) {
      this.logger.error(
        `Error ejecutando snapshot para config ${configId}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private stopAll(): void {
    for (const [id, job] of this.scheduledJobs) {
      job.stop();
      this.logger.debug(`Job detenido: ${id}`);
    }
    this.scheduledJobs.clear();
    this.logger.log('Todos los jobs han sido detenidos');
  }
}
