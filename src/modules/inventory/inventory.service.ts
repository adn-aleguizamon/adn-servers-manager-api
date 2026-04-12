import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateInventoryCycleDto } from './dto/create-inventory-cycle.dto';
import { QueryInventoryCyclesDto } from './dto/query-inventory-cycles.dto';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(private prisma: PrismaService) {}

  async create(createDto: CreateInventoryCycleDto) {
    const inventoryDate = new Date(createDto.inventoryDate);

    const existing = await this.prisma.inventoryCycle.findUnique({
      where: { inventoryDate },
    });

    if (existing) {
      throw new BadRequestException(
        `Inventory cycle for date ${createDto.inventoryDate} already exists`
      );
    }

    const cycle = await this.prisma.inventoryCycle.create({
      data: {
        inventoryDate,
        triggeredBy: createDto.triggeredBy || 'manual',
        triggeredByUser: createDto.triggeredByUser,
        status: 'pending',
      },
    });

    this.executeInventory(cycle.id).catch(error => {
      this.logger.error(`Error executing inventory ${cycle.id}:`, error);
    });

    return cycle;
  }

  async findAll(query: QueryInventoryCyclesDto) {
    const { page = 1, limit = 20, status, dateFrom, dateTo } = query;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (dateFrom || dateTo) {
      where.inventoryDate = {};
      if (dateFrom) {
        where.inventoryDate.gte = new Date(dateFrom);
      }
      if (dateTo) {
        where.inventoryDate.lte = new Date(dateTo);
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.inventoryCycle.findMany({
        where,
        skip,
        take: limit,
        orderBy: { inventoryDate: 'desc' },
      }),
      this.prisma.inventoryCycle.count({ where }),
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
    const cycle = await this.prisma.inventoryCycle.findUnique({
      where: { id },
      include: {
        details: {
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
          orderBy: [
            { isCritical: 'desc' },
            { requiresAttention: 'desc' },
          ],
        },
      },
    });

    if (!cycle) {
      throw new NotFoundException(`Inventory cycle with ID ${id} not found`);
    }

    return cycle;
  }

  async getLatest() {
    return this.prisma.inventoryCycle.findFirst({
      orderBy: { inventoryDate: 'desc' },
    });
  }

  async findByDate(date: string) {
    const inventoryDate = new Date(date);
    return this.prisma.inventoryCycle.findUnique({
      where: { inventoryDate },
    });
  }

  async deleteOldInventories(cutoffDate: Date): Promise<number> {
    const result = await this.prisma.inventoryCycle.deleteMany({
      where: {
        inventoryDate: {
          lt: cutoffDate,
        },
      },
    });

    return result.count;
  }

  private async executeInventory(cycleId: string) {
    this.logger.log(`Starting inventory execution for cycle ${cycleId}`);

    try {
      await this.prisma.inventoryCycle.update({
        where: { id: cycleId },
        data: {
          status: 'in_progress',
          startedAt: new Date(),
        },
      });

      const cycle = await this.prisma.inventoryCycle.findUnique({
        where: { id: cycleId },
      });

      const databases = await this.prisma.database.findMany({
        where: {
          deletedAt: null,
          status: 'active',
          monitoringEnabled: true,
        },
      });

      this.logger.log(`Found ${databases.length} databases to audit`);

      const inventoryDate = cycle.inventoryDate;
      const startOfDay = new Date(inventoryDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(inventoryDate);
      endOfDay.setHours(23, 59, 59, 999);

      let backupsExpected = 0;
      let backupsCompleted = 0;
      let backupsFailed = 0;
      let backupsMissing = 0;
      let healthChecksExpected = 0;
      let healthChecksCompleted = 0;
      let healthChecksFailed = 0;
      let healthChecksMissing = 0;
      let criticalIssuesCount = 0;
      let warningsCount = 0;

      for (const database of databases) {
        const backupLog = await this.prisma.backupLog.findFirst({
          where: {
            databaseId: database.id,
            startedAt: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
          orderBy: { startedAt: 'desc' },
        });

        const healthLog = await this.prisma.healthLog.findFirst({
          where: {
            databaseId: database.id,
            checkedAt: {
              gte: startOfDay,
              lte: endOfDay,
            },
          },
          orderBy: { checkedAt: 'desc' },
        });

        let backupStatus = 'missing';
        if (backupLog) {
          backupStatus = backupLog.status;
        }

        let healthStatus = 'missing';
        if (healthLog) {
          healthStatus = healthLog.status;
        }

        if (database.backupEnabled) {
          backupsExpected++;
          if (backupLog) {
            if (backupLog.status === 'success') {
              backupsCompleted++;
            } else {
              backupsFailed++;
            }
          } else {
            backupsMissing++;
          }
        }

        healthChecksExpected++;
        if (healthLog) {
          if (healthLog.status === 'healthy') {
            healthChecksCompleted++;
          } else if (healthLog.status === 'failed') {
            healthChecksFailed++;
          } else {
            healthChecksCompleted++;
            if (healthLog.status === 'warning') {
              warningsCount++;
            } else if (healthLog.status === 'critical') {
              criticalIssuesCount++;
            }
          }
        } else {
          healthChecksMissing++;
        }

        const requiresAttention =
          backupStatus === 'missing' ||
          backupStatus === 'failed' ||
          healthStatus === 'warning' ||
          healthStatus === 'critical' ||
          healthStatus === 'missing';

        const isCritical =
          backupStatus === 'missing' ||
          backupStatus === 'failed' ||
          healthStatus === 'critical';

        if (isCritical) {
          criticalIssuesCount++;
        } else if (requiresAttention) {
          warningsCount++;
        }

        await this.prisma.inventoryDetail.create({
          data: {
            cycleId,
            databaseId: database.id,
            backupStatus,
            backupLogId: backupLog?.id,
            backupExecutedAt: backupLog?.startedAt,
            backupSize: backupLog?.backupSize,
            backupError: backupLog?.errorMessage,
            healthStatus,
            healthLogId: healthLog?.id,
            healthExecutedAt: healthLog?.checkedAt,
            healthIssuesCount: healthLog?.tablesWithErrors || 0,
            healthIssues: healthLog?.issues,
            healthError: healthLog?.errorMessage,
            requiresAttention,
            isCritical,
          },
        });
      }

      await this.prisma.inventoryCycle.update({
        where: { id: cycleId },
        data: {
          status: 'completed',
          completedAt: new Date(),
          totalDatabases: databases.length,
          backupsExpected,
          backupsCompleted,
          backupsFailed,
          backupsMissing,
          healthChecksExpected,
          healthChecksCompleted,
          healthChecksFailed,
          healthChecksMissing,
          criticalIssuesCount,
          warningsCount,
          summary: {
            duration: Math.floor((Date.now() - cycle.startedAt.getTime()) / 1000),
            backupCoverage: backupsExpected > 0 ? ((backupsCompleted / backupsExpected) * 100).toFixed(2) : 0,
            healthCoverage: healthChecksExpected > 0 ? ((healthChecksCompleted / healthChecksExpected) * 100).toFixed(2) : 0,
            databasesNeedingAttention: criticalIssuesCount + warningsCount,
          },
        },
      });

      this.logger.log(`Inventory execution completed for cycle ${cycleId}`);
    } catch (error) {
      this.logger.error(`Inventory execution failed for cycle ${cycleId}:`, error);

      await this.prisma.inventoryCycle.update({
        where: { id: cycleId },
        data: {
          status: 'failed',
          completedAt: new Date(),
        },
      });

      throw error;
    }
  }
}
