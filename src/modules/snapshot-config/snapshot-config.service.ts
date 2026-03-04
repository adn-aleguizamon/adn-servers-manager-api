import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NetcupServersService } from '../netcup/netcup-servers.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SnapshotSchedulerService } from '../snapshot-execution/snapshot-scheduler.service';
import { CreateSnapshotConfigDto } from './dto/create-snapshot-config.dto';
import { UpdateSnapshotConfigDto } from './dto/update-snapshot-config.dto';
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
const cronParser = require('cron-parser');

@Injectable()
export class SnapshotConfigService {
  private readonly logger = new Logger(SnapshotConfigService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly netcupServers: NetcupServersService,
    private readonly auditLogService: AuditLogService,
    @Inject(forwardRef(() => SnapshotSchedulerService))
    private readonly schedulerService: SnapshotSchedulerService,
  ) {}

  async findAll(query: {
    page?: number;
    limit?: number;
    enabled?: boolean;
    search?: string;
  }) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: {
      enabled?: boolean;
      netcupServerName?: { contains: string; mode: 'insensitive' };
    } = {};

    if (query.enabled !== undefined) {
      where.enabled = query.enabled;
    }

    if (query.search) {
      where.netcupServerName = {
        contains: query.search,
        mode: 'insensitive',
      };
    }

    const [configs, total] = await Promise.all([
      this.prisma.snapshotConfig.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          netcupServerId: true,
          netcupServerName: true,
          schedule: true,
          timezone: true,
          diskName: true,
          onlineSnapshot: true,
          shutdownBefore: true,
          startupAfter: true,
          retentionDays: true,
          maxSnapshots: true,
          enabled: true,
          description: true,
          createdBy: true,
          updatedBy: true,
          createdAt: true,
          updatedAt: true,
          executions: {
            take: 1,
            orderBy: { startedAt: 'desc' },
            select: {
              id: true,
              status: true,
              startedAt: true,
              completedAt: true,
            },
          },
        },
      }),
      this.prisma.snapshotConfig.count({ where }),
    ]);

    const enrichedConfigs = configs.map((config) => ({
      ...config,
      lastExecution: config.executions[0] || null,
      nextExecutionAt: this.calculateNextExecution(
        config.schedule,
        config.timezone,
      ),
      executions: undefined,
    }));

    return {
      data: enrichedConfigs,
      meta: {
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  }

  async findOne(id: string) {
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id },
      include: {
        executions: {
          take: 5,
          orderBy: { startedAt: 'desc' },
          select: {
            id: true,
            status: true,
            startedAt: true,
            completedAt: true,
            snapshotName: true,
          },
        },
      },
    });

    if (!config) {
      throw new NotFoundException(`Configuración con ID ${id} no encontrada`);
    }

    return {
      ...config,
      recentExecutions: config.executions,
      executions: undefined,
    };
  }

  async create(dto: CreateSnapshotConfigDto, userEmail: string) {
    await this.validateServerExists(dto.netcupServerId);

    await this.validateNoDuplicateServer(dto.netcupServerId);

    this.validateCronExpression(dto.schedule);

    const server = await this.netcupServers.getServer(dto.netcupServerId);
    const netcupServerName = server.nickname || server.name;

    const finalDto = { ...dto };
    if (dto.onlineSnapshot) {
      finalDto.shutdownBefore = false;
      finalDto.startupAfter = false;
    }

    const config = await this.prisma.snapshotConfig.create({
      data: {
        netcupServerId: finalDto.netcupServerId,
        netcupServerName,
        schedule: finalDto.schedule,
        timezone: finalDto.timezone || 'America/Caracas',
        diskName: finalDto.onlineSnapshot ? null : (finalDto.diskName || 'vda'),
        onlineSnapshot: finalDto.onlineSnapshot || false,
        shutdownBefore: finalDto.shutdownBefore ?? true,
        startupAfter: finalDto.startupAfter ?? true,
        retentionDays: finalDto.retentionDays || 30,
        maxSnapshots: finalDto.maxSnapshots || 10,
        description: finalDto.description,
        createdBy: userEmail,
      },
    });

    await this.auditLogService.create({
      userEmail,
      action: 'config.created',
      entityType: 'snapshot_config',
      entityId: config.id,
      changes: {
        netcupServerId: config.netcupServerId,
        schedule: config.schedule,
      },
    });

    this.logger.log(
      `Config creada para servidor ${config.netcupServerId} por ${userEmail}`,
    );

    await this.schedulerService.reloadConfig(config.id);

    return config;
  }

  async update(id: string, dto: UpdateSnapshotConfigDto, userEmail: string) {
    const existing = await this.prisma.snapshotConfig.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Configuración con ID ${id} no encontrada`);
    }

    if (dto.schedule) {
      this.validateCronExpression(dto.schedule);
    }

    const finalDto = { ...dto };
    if (dto.onlineSnapshot === true) {
      finalDto.shutdownBefore = false;
      finalDto.startupAfter = false;
    }

    const before = { ...existing };
    const config = await this.prisma.snapshotConfig.update({
      where: { id },
      data: {
        ...finalDto,
        updatedBy: userEmail,
      },
    });

    const changes = this.calculateChanges(before, config);

    await this.auditLogService.create({
      userEmail,
      action: 'config.updated',
      entityType: 'snapshot_config',
      entityId: config.id,
      changes,
    });

    this.logger.log(`Config ${id} actualizada por ${userEmail}`);

    await this.schedulerService.reloadConfig(config.id);

    return config;
  }

  async remove(id: string, userEmail: string) {
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id },
    });

    if (!config) {
      throw new NotFoundException(`Configuración con ID ${id} no encontrada`);
    }

    await this.prisma.snapshotConfig.delete({
      where: { id },
    });

    await this.auditLogService.create({
      userEmail,
      action: 'config.deleted',
      entityType: 'snapshot_config',
      entityId: id,
      changes: {
        netcupServerId: config.netcupServerId,
        netcupServerName: config.netcupServerName,
      },
    });

    this.logger.log(`Config ${id} eliminada por ${userEmail}`);

    this.schedulerService.unscheduleConfig(id);

    return {
      message: 'Configuración eliminada exitosamente',
      id,
    };
  }

  async toggle(id: string, userEmail: string) {
    const config = await this.prisma.snapshotConfig.findUnique({
      where: { id },
    });

    if (!config) {
      throw new NotFoundException(`Configuración con ID ${id} no encontrada`);
    }

    const newEnabled = !config.enabled;

    const updated = await this.prisma.snapshotConfig.update({
      where: { id },
      data: {
        enabled: newEnabled,
        updatedBy: userEmail,
      },
    });

    const action = newEnabled ? 'config.enabled' : 'config.disabled';

    await this.auditLogService.create({
      userEmail,
      action,
      entityType: 'snapshot_config',
      entityId: id,
      changes: { enabled: newEnabled },
    });

    this.logger.log(
      `Config ${id} ${newEnabled ? 'habilitada' : 'deshabilitada'} por ${userEmail}`,
    );

    await this.schedulerService.reloadConfig(id);

    return {
      id: updated.id,
      enabled: updated.enabled,
      message: newEnabled
        ? 'Automatización reanudada'
        : 'Automatización pausada',
    };
  }

  private async validateServerExists(serverId: number): Promise<void> {
    try {
      await this.netcupServers.getServer(serverId);
    } catch {
      throw new BadRequestException(`Servidor ${serverId} no existe en Netcup`);
    }
  }

  private async validateNoDuplicateServer(serverId: number): Promise<void> {
    const existing = await this.prisma.snapshotConfig.findUnique({
      where: { netcupServerId: serverId },
    });

    if (existing) {
      throw new ConflictException(
        `Ya existe una configuración para el servidor ${serverId}`,
      );
    }
  }

  private validateCronExpression(schedule: string): void {
    // Validación de formato cron estándar (5 campos: minuto hora día mes día-semana)
    const parts = schedule.trim().split(/\s+/);

    if (parts.length !== 5) {
      throw new BadRequestException(
        `Expresión cron inválida: ${schedule}. Debe tener 5 campos (minuto hora día mes día-semana)`,
      );
    }

    // Validar cada campo
    const validations = [
      { min: 0, max: 59, name: 'minuto' }, // minuto
      { min: 0, max: 23, name: 'hora' }, // hora
      { min: 1, max: 31, name: 'día' }, // día del mes
      { min: 1, max: 12, name: 'mes' }, // mes
      { min: 0, max: 6, name: 'día-semana' }, // día de la semana
    ];

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const validation = validations[i];

      // Permitir *, */n, n, n-m, n,m
      if (part === '*') continue;

      if (part.includes('/')) {
        const [base, step] = part.split('/');
        if (
          base !== '*' &&
          !this.isValidCronValue(base, validation.min, validation.max)
        ) {
          throw new BadRequestException(
            `Expresión cron inválida en ${validation.name}: ${part}`,
          );
        }
        if (!this.isValidCronValue(step, 1, validation.max)) {
          throw new BadRequestException(
            `Expresión cron inválida en ${validation.name}: ${part}`,
          );
        }
        continue;
      }

      if (part.includes(',')) {
        const values = part.split(',');
        for (const value of values) {
          if (!this.isValidCronValue(value, validation.min, validation.max)) {
            throw new BadRequestException(
              `Expresión cron inválida en ${validation.name}: ${value}`,
            );
          }
        }
        continue;
      }

      if (part.includes('-')) {
        const [start, end] = part.split('-');
        if (
          !this.isValidCronValue(start, validation.min, validation.max) ||
          !this.isValidCronValue(end, validation.min, validation.max)
        ) {
          throw new BadRequestException(
            `Expresión cron inválida en ${validation.name}: ${part}`,
          );
        }
        continue;
      }

      if (!this.isValidCronValue(part, validation.min, validation.max)) {
        throw new BadRequestException(
          `Expresión cron inválida en ${validation.name}: ${part}`,
        );
      }
    }
  }

  private isValidCronValue(value: string, min: number, max: number): boolean {
    const num = parseInt(value, 10);
    return !isNaN(num) && num >= min && num <= max;
  }

  private calculateNextExecution(
    schedule: string,
    timezone: string,
  ): Date | null {
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      const interval = cronParser.parseExpression(schedule, {
        tz: timezone,
      });
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
      return interval.next().toDate();
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.logger.warn(`Error calculando próxima ejecución: ${errorMessage}`);
      return null;
    }
  }

  private calculateChanges(
    before: Record<string, unknown>,
    after: Record<string, unknown>,
  ): Record<string, { before: unknown; after: unknown }> {
    const changes: Record<string, any> = {};
    const fields = [
      'schedule',
      'timezone',
      'diskName',
      'onlineSnapshot',
      'shutdownBefore',
      'startupAfter',
      'retentionDays',
      'maxSnapshots',
      'enabled',
      'description',
    ];

    for (const field of fields) {
      if (before[field] !== after[field]) {
        changes[field] = { before: before[field], after: after[field] };
      }
    }

    return changes;
  }
}
