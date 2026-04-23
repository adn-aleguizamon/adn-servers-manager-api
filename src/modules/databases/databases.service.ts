import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateDatabaseDto } from './dto/create-database.dto';
import { UpdateDatabaseDto } from './dto/update-database.dto';
import { QueryDatabasesDto } from './dto/query-databases.dto';

@Injectable()
export class DatabasesService {
  constructor(private prisma: PrismaService) {}

  private serializeDatabase<T extends { sizeBytes?: bigint | null }>(db: T): Omit<T, 'sizeBytes'> & { sizeBytes: string | null } {
    return {
      ...db,
      sizeBytes: db.sizeBytes !== null && db.sizeBytes !== undefined ? db.sizeBytes.toString() : null,
    };
  }

  async create(createDto: CreateDatabaseDto, userId?: string) {
    const server = await this.prisma.databaseServer.findUnique({
      where: { id: createDto.serverId },
    });

    if (!server || server.deletedAt) {
      throw new BadRequestException(
        `Database server with ID ${createDto.serverId} not found`,
      );
    }

    const existing = await this.prisma.database.findFirst({
      where: {
        serverId: createDto.serverId,
        databaseName: createDto.databaseName,
        deletedAt: null,
      },
    });

    if (existing) {
      throw new BadRequestException(
        `Database ${createDto.databaseName} already exists on server ${server.name}`,
      );
    }

    const database = await this.prisma.database.create({
      data: {
        ...createDto,
        createdBy: userId,
        updatedBy: userId,
      },
      include: {
        server: {
          select: {
            id: true,
            name: true,
            engine: true,
            host: true,
            port: true,
          },
        },
      },
    });
    return this.serializeDatabase(database);
  }

  async findAll(query: QueryDatabasesDto) {
    const {
      page = 1,
      limit = 20,
      search,
      serverId,
      serverName,
      physicalServerId,
      status,
      healthStatus,
      priority,
      tag,
      monitoringEnabled,
      backupEnabled,
      includeDeleted = false,
      onlyCritical = false,
      sortBy = 'databaseName',
      sortOrder = 'asc',
    } = query;

    const skip = (page - 1) * limit;

    const where: any = {};

    if (!includeDeleted) {
      where.deletedAt = null;
    }

    if (search) {
      where.OR = [
        { databaseName: { contains: search, mode: 'insensitive' } },
        { owner: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (serverId) {
      where.serverId = serverId;
    }

    if (serverName) {
      where.server = {
        name: { contains: serverName, mode: 'insensitive' },
      };
    }

    if (physicalServerId) {
      where.server = {
        ...where.server,
        containerId: physicalServerId,
      };
    }

    if (status) {
      where.status = status;
    }

    if (healthStatus) {
      where.healthStatus = healthStatus;
    }

    if (priority) {
      where.priority = priority;
    }

    if (tag) {
      where.tags = { has: tag };
    }

    if (monitoringEnabled !== undefined) {
      where.monitoringEnabled = monitoringEnabled;
    }

    if (backupEnabled !== undefined) {
      where.backupEnabled = backupEnabled;
    }

    if (onlyCritical) {
      where.OR = [{ healthStatus: 'critical' }, { priority: 'critical' }];
    }

    const orderBy: any = {};
    if (sortBy === 'databaseName') {
      orderBy.databaseName = sortOrder;
    } else if (sortBy === 'priority') {
      orderBy.priority = sortOrder;
    } else if (sortBy === 'healthStatus') {
      orderBy.healthStatus = sortOrder;
    } else if (sortBy === 'lastBackupAt') {
      orderBy.lastBackupAt = sortOrder;
    } else if (sortBy === 'sizeBytes') {
      orderBy.sizeBytes = sortOrder;
    } else if (sortBy === 'createdAt') {
      orderBy.createdAt = sortOrder;
    } else {
      orderBy.databaseName = 'asc';
    }

    const [data, total] = await Promise.all([
      this.prisma.database.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          server: {
            select: {
              id: true,
              name: true,
              engine: true,
              host: true,
              port: true,
              status: true,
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
      }),
      this.prisma.database.count({ where }),
    ]);

    // Transformar BigInt a string para serialización JSON
    const serializedData = data.map(db => ({
      ...db,
      sizeBytes: db.sizeBytes !== null && db.sizeBytes !== undefined 
        ? db.sizeBytes.toString() 
        : null,
    }));

    return {
      data: serializedData,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const database = await this.prisma.database.findUnique({
      where: { id },
      include: {
        server: true,
        backupLogs: {
          take: 5,
          orderBy: { startedAt: 'desc' },
          select: {
            id: true,
            status: true,
            startedAt: true,
            completedAt: true,
            backupSize: true,
          },
        },
        healthLogs: {
          take: 5,
          orderBy: { checkedAt: 'desc' },
          select: {
            id: true,
            status: true,
            checkedAt: true,
            tablesChecked: true,
            tablesWithErrors: true,
          },
        },
      },
    });

    if (!database || database.deletedAt) {
      throw new NotFoundException(`Database with ID ${id} not found`);
    }

    return this.serializeDatabase(database);
  }

  async findWithIssues() {
    const databases = await this.prisma.database.findMany({
      where: {
        deletedAt: null,
        OR: [
          { healthStatus: 'warning' },
          { healthStatus: 'critical' },
        ],
      },
      include: {
        server: {
          select: {
            id: true,
            name: true,
            engine: true,
            host: true,
            port: true,
          },
        },
      },
      orderBy: {
        lastHealthCheckAt: 'desc',
      },
    });
    return databases.map(db => this.serializeDatabase(db));
  }

  async update(id: string, updateDto: UpdateDatabaseDto, userId?: string) {
    await this.findOne(id);

    const database = await this.prisma.database.update({
      where: { id },
      data: {
        ...updateDto,
        updatedBy: userId,
      },
      include: {
        server: {
          select: {
            id: true,
            name: true,
            engine: true,
          },
        },
      },
    });
    return this.serializeDatabase(database);
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.database.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 'inactive',
      },
    });
  }

  async updateBulk(
    ids: string[],
    updateDto: Partial<UpdateDatabaseDto>,
    userId?: string,
  ) {
    return this.prisma.database.updateMany({
      where: {
        id: { in: ids },
        deletedAt: null,
      },
      data: {
        ...updateDto,
        updatedBy: userId,
      },
    });
  }

  async getStatistics(serverId?: string) {
    const where: any = { deletedAt: null };
    if (serverId) {
      where.serverId = serverId;
    }

    const [
      total,
      active,
      inactive,
      healthy,
      warning,
      critical,
      withBackup,
      withoutBackup,
    ] = await Promise.all([
      this.prisma.database.count({ where }),
      this.prisma.database.count({ where: { ...where, status: 'active' } }),
      this.prisma.database.count({ where: { ...where, status: 'inactive' } }),
      this.prisma.database.count({
        where: { ...where, healthStatus: 'healthy' },
      }),
      this.prisma.database.count({
        where: { ...where, healthStatus: 'warning' },
      }),
      this.prisma.database.count({
        where: { ...where, healthStatus: 'critical' },
      }),
      this.prisma.database.count({
        where: {
          ...where,
          lastBackupAt: { not: null },
        },
      }),
      this.prisma.database.count({
        where: {
          ...where,
          lastBackupAt: null,
        },
      }),
    ]);

    return {
      total,
      byStatus: { active, inactive },
      byHealth: { healthy, warning, critical },
      byBackup: { withBackup, withoutBackup },
      backupCoverage: total > 0 ? ((withBackup / total) * 100).toFixed(2) : 0,
    };
  }
}
