import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateHealthLogDto } from './dto/create-health-log.dto';
import { QueryHealthLogsDto } from './dto/query-health-logs.dto';

@Injectable()
export class HealthLogsService {
  constructor(private prisma: PrismaService) {}

  async create(createDto: CreateHealthLogDto) {
    const database = await this.prisma.database.findUnique({
      where: { id: createDto.databaseId },
    });

    if (!database || database.deletedAt) {
      throw new BadRequestException(`Database with ID ${createDto.databaseId} not found`);
    }

    const healthLog = await this.prisma.healthLog.create({
      data: createDto,
    });

    await this.prisma.database.update({
      where: { id: createDto.databaseId },
      data: {
        lastHealthCheckAt: new Date(createDto.checkedAt),
        healthStatus: createDto.status,
      },
    });

    return healthLog;
  }

  async findAll(query: QueryHealthLogsDto) {
    const {
      page = 1,
      limit = 20,
      databaseId,
      serverId,
      serverName,
      status,
      source,
      dateFrom,
      dateTo,
      physicalServerId,
      search,
      orderBy = 'checkedAt',
      orderDirection = 'desc',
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
          ...where.database?.server,
          name: { contains: serverName, mode: 'insensitive' },
        },
      };
    }

    if (status) {
      where.status = status;
    }

    if (source) {
      where.source = source;
    }

    if (dateFrom || dateTo) {
      where.checkedAt = {};
      if (dateFrom) {
        where.checkedAt.gte = new Date(dateFrom);
      }
      if (dateTo) {
        where.checkedAt.lte = new Date(dateTo);
      }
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

    if (search) {
      where.database = {
        ...where.database,
        databaseName: {
          contains: search,
          mode: 'insensitive',
        },
      };
    }

    const orderByClause: any = {};
    if (orderBy === 'databaseName') {
      orderByClause.database = { databaseName: orderDirection };
    } else {
      orderByClause[orderBy] = orderDirection;
    }

    const [data, total] = await Promise.all([
      this.prisma.healthLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: orderByClause,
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
      this.prisma.healthLog.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const healthLog = await this.prisma.healthLog.findUnique({
      where: { id },
      include: {
        database: {
          include: {
            server: true,
          },
        },
      },
    });

    if (!healthLog) {
      throw new NotFoundException(`Health log with ID ${id} not found`);
    }

    return healthLog;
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
      healthy,
      warning,
      critical,
      failed,
      last24h,
      avgDuration,
      totalTablesChecked,
      totalTablesRepaired,
    ] = await Promise.all([
      this.prisma.healthLog.count({ where }),
      this.prisma.healthLog.count({ where: { ...where, status: 'healthy' } }),
      this.prisma.healthLog.count({ where: { ...where, status: 'warning' } }),
      this.prisma.healthLog.count({ where: { ...where, status: 'critical' } }),
      this.prisma.healthLog.count({ where: { ...where, status: 'failed' } }),
      this.prisma.healthLog.count({
        where: {
          ...where,
          checkedAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        },
      }),
      this.prisma.healthLog.aggregate({
        where: { ...where, duration: { not: null } },
        _avg: { duration: true },
      }),
      this.prisma.healthLog.aggregate({
        where: { ...where, tablesChecked: { not: null } },
        _sum: { tablesChecked: true },
      }),
      this.prisma.healthLog.aggregate({
        where: { ...where, tablesRepaired: { not: null } },
        _sum: { tablesRepaired: true },
      }),
    ]);

    return {
      total,
      byStatus: { healthy, warning, critical, failed },
      last24h,
      avgDuration: avgDuration._avg.duration || 0,
      totalTablesChecked: totalTablesChecked._sum.tablesChecked || 0,
      totalTablesRepaired: totalTablesRepaired._sum.tablesRepaired || 0,
      healthyRate: total > 0 ? ((healthy / total) * 100).toFixed(2) : 0,
    };
  }

  async getLatestByDatabase(databaseId: string) {
    return this.prisma.healthLog.findFirst({
      where: { databaseId },
      orderBy: { checkedAt: 'desc' },
    });
  }

  async getDatabasesWithIssues() {
    const logsWithIssues = await this.prisma.healthLog.findMany({
      where: {
        status: {
          in: ['warning', 'critical'],
        },
      },
      orderBy: { checkedAt: 'desc' },
      include: {
        database: {
          select: {
            id: true,
            databaseName: true,
            server: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      distinct: ['databaseId'],
    });

    return logsWithIssues;
  }
}
