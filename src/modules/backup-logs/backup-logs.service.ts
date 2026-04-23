import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateBackupLogDto } from './dto/create-backup-log.dto';
import { QueryBackupLogsDto } from './dto/query-backup-logs.dto';

@Injectable()
export class BackupLogsService {
  constructor(private prisma: PrismaService) {}

  async create(createDto: CreateBackupLogDto) {
    const database = await this.prisma.database.findUnique({
      where: { id: createDto.databaseId },
    });

    if (!database || database.deletedAt) {
      throw new BadRequestException(
        `Database with ID ${createDto.databaseId} not found`,
      );
    }

    let duration = createDto.duration;
    if (!duration && createDto.completedAt) {
      const start = new Date(createDto.startedAt).getTime();
      const end = new Date(createDto.completedAt).getTime();
      duration = Math.floor((end - start) / 1000);
    }

    const backupLog = await this.prisma.backupLog.create({
      data: {
        ...createDto,
        duration,
        backupSize: createDto.backupSize ? BigInt(createDto.backupSize) : null,
      },
    });

    if (createDto.status === 'success') {
      await this.prisma.database.update({
        where: { id: createDto.databaseId },
        data: {
          lastBackupAt: new Date(createDto.startedAt),
        },
      });
    }

    // Convertir BigInt a Number para evitar error de serialización JSON
    return {
      ...backupLog,
      backupSize: backupLog.backupSize ? Number(backupLog.backupSize) : null,
    };
  }

  async findAll(query: QueryBackupLogsDto) {
    const {
      page = 1,
      limit = 20,
      databaseId,
      serverId,
      physicalServerId,
      serverName,
      status,
      backupType,
      source,
      dateFrom,
      dateTo,
      sortBy = 'startedAt',
      sortOrder = 'desc',
    } = query;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (databaseId) {
      where.databaseId = databaseId;
    }

    if (serverId) {
      where.serverId = serverId;
    }

    if (serverName) {
      where.database = {
        ...where.database,
        server: {
          name: { contains: serverName, mode: 'insensitive' },
        },
      };
    }

    if (physicalServerId) {
      where.database = {
        ...where.database,
        server: {
          ...where.database?.server,
          containerId: physicalServerId,
        },
      };
    }

    if (status) {
      where.status = status;
    }

    if (backupType) {
      where.backupType = backupType;
    }

    if (source) {
      where.source = source;
    }

    if (dateFrom || dateTo) {
      where.startedAt = {};
      if (dateFrom) {
        where.startedAt.gte = new Date(dateFrom);
      }
      if (dateTo) {
        where.startedAt.lte = new Date(dateTo);
      }
    }

    // Configurar ordenamiento
    const orderBy: any = {};
    if (sortBy === 'startedAt') {
      orderBy.startedAt = sortOrder;
    } else if (sortBy === 'duration') {
      orderBy.duration = sortOrder;
    } else if (sortBy === 'backupSize') {
      orderBy.backupSize = sortOrder;
    } else if (sortBy === 'status') {
      orderBy.status = sortOrder;
    } else {
      orderBy.startedAt = 'desc';
    }

    const [data, total] = await Promise.all([
      this.prisma.backupLog.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          database: {
            select: {
              id: true,
              databaseName: true,
              server: {
                select: {
                  id: true,
                  name: true,
                  engine: true,
                  containerId: true,
                  server: {
                    select: {
                      id: true,
                      name: true,
                      ipAddress: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.backupLog.count({ where }),
    ]);

    const sanitizedData = data.map((log) => ({
      ...log,
      backupSize: log.backupSize ? Number(log.backupSize) : null,
    }));

    return {
      data: sanitizedData,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const backupLog = await this.prisma.backupLog.findUnique({
      where: { id },
      include: {
        database: {
          include: {
            server: true,
          },
        },
      },
    });

    if (!backupLog) {
      throw new NotFoundException(`Backup log with ID ${id} not found`);
    }

    return {
      ...backupLog,
      backupSize: backupLog.backupSize ? Number(backupLog.backupSize) : null,
    };
  }

  async getStatistics(databaseId?: string, serverId?: string) {
    const where: any = {};
    if (databaseId) {
      where.databaseId = databaseId;
    }
    if (serverId) {
      where.serverId = serverId;
    }

    const [
      total,
      successful,
      failed,
      partial,
      last24h,
      avgDuration,
      totalSize,
    ] = await Promise.all([
      this.prisma.backupLog.count({ where }),
      this.prisma.backupLog.count({ where: { ...where, status: 'success' } }),
      this.prisma.backupLog.count({ where: { ...where, status: 'failed' } }),
      this.prisma.backupLog.count({ where: { ...where, status: 'partial' } }),
      this.prisma.backupLog.count({
        where: {
          ...where,
          startedAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        },
      }),
      this.prisma.backupLog.aggregate({
        where: { ...where, duration: { not: null } },
        _avg: { duration: true },
      }),
      this.prisma.backupLog.aggregate({
        where: { ...where, backupSize: { not: null } },
        _sum: { backupSize: true },
      }),
    ]);

    const totalSizeNum = totalSize._sum.backupSize ? Number(totalSize._sum.backupSize) : 0;
    const avgSize = total > 0 ? totalSizeNum / total : 0;

    return {
      total,
      successful,
      failed,
      partial,
      last24h,
      avgDuration: avgDuration._avg.duration || 0,
      totalSize: totalSizeNum,
      averageSize: avgSize,
      successRate: total > 0 ? ((successful / total) * 100).toFixed(2) : 0,
      byStatus: { successful, failed, partial },
    };
  }
}
