import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getStats() {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalDatabases,
      activeDatabases,
      totalServers,
      activeServers,
      databasesWithBackup,
      criticalDatabases,
    ] = await Promise.all([
      this.prisma.database.count({
        where: { deletedAt: null },
      }),
      this.prisma.database.count({
        where: { deletedAt: null, status: 'active' },
      }),
      this.prisma.databaseServer.count({
        where: { deletedAt: null },
      }),
      this.prisma.databaseServer.count({
        where: { deletedAt: null, status: 'active' },
      }),
      this.prisma.database.count({
        where: {
          deletedAt: null,
          lastBackupAt: { not: null },
        },
      }),
      this.prisma.database.count({
        where: {
          deletedAt: null,
          healthStatus: 'critical',
        },
      }),
    ]);

    const backupCoverage =
      totalDatabases > 0
        ? Math.round((databasesWithBackup / totalDatabases) * 100)
        : 0;

    const coverageHistory = await this.getCoverageHistory(
      thirtyDaysAgo,
      now,
      totalDatabases,
    );
    const healthHistory = await this.getHealthHistory(thirtyDaysAgo, now);

    return {
      totalDatabases,
      activeDatabases,
      totalServers,
      activeServers,
      backupCoverage,
      databasesWithBackup,
      criticalDatabases,
      coverageHistory,
      healthHistory,
    };
  }

  private async getCoverageHistory(
    startDate: Date,
    endDate: Date,
    totalDatabases: number,
  ) {
    const dailyData = new Map<string, Set<string>>();

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateKey = d.toISOString().split('T')[0];
      dailyData.set(dateKey, new Set());
    }

    const backupLogs = await this.prisma.backupLog.findMany({
      where: {
        startedAt: {
          gte: startDate,
          lte: endDate,
        },
        status: 'success',
      },
      select: {
        databaseId: true,
        startedAt: true,
      },
      orderBy: {
        startedAt: 'asc',
      },
    });

    backupLogs.forEach((log) => {
      const dateKey = log.startedAt.toISOString().split('T')[0];
      if (dailyData.has(dateKey)) {
        dailyData.get(dateKey).add(log.databaseId);
      }
    });

    const result = [];
    for (const [date, databaseIds] of dailyData.entries()) {
      const coverage =
        totalDatabases > 0
          ? Math.round((databaseIds.size / totalDatabases) * 100)
          : 0;
      result.push({ date, coverage });
    }

    return result;
  }

  private async getHealthHistory(startDate: Date, endDate: Date) {
    const dailyData = new Map<
      string,
      { healthy: Set<string>; warning: Set<string>; critical: Set<string> }
    >();

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const dateKey = d.toISOString().split('T')[0];
      dailyData.set(dateKey, {
        healthy: new Set(),
        warning: new Set(),
        critical: new Set(),
      });
    }

    const healthLogs = await this.prisma.healthLog.findMany({
      where: {
        checkedAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        databaseId: true,
        status: true,
        checkedAt: true,
      },
      orderBy: {
        checkedAt: 'asc',
      },
    });

    healthLogs.forEach((log) => {
      const dateKey = log.checkedAt.toISOString().split('T')[0];
      if (dailyData.has(dateKey)) {
        const dayData = dailyData.get(dateKey);
        if (log.status === 'healthy') {
          dayData.healthy.add(log.databaseId);
        } else if (log.status === 'warning') {
          dayData.warning.add(log.databaseId);
        } else if (log.status === 'critical') {
          dayData.critical.add(log.databaseId);
        }
      }
    });

    const result = [];
    for (const [date, data] of dailyData.entries()) {
      result.push({
        date,
        healthy: data.healthy.size,
        warning: data.warning.size,
        critical: data.critical.size,
      });
    }

    return result;
  }

  async getCriticalDatabases() {
    return this.prisma.database.findMany({
      where: {
        deletedAt: null,
        healthStatus: 'critical',
      },
      include: {
        server: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        lastHealthCheckAt: 'desc',
      },
    });
  }

  async getRecentActivity(limit: number = 10) {
    const [recentBackups, recentHealthChecks, recentAlerts] =
      await Promise.all([
        this.prisma.backupLog.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            database: {
              select: {
                databaseName: true,
                server: { select: { name: true } },
              },
            },
          },
        }),
        this.prisma.healthLog.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            database: {
              select: {
                databaseName: true,
                server: { select: { name: true } },
              },
            },
          },
        }),
        this.prisma.alert.findMany({
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            database: { select: { databaseName: true } },
            server: { select: { name: true } },
          },
        }),
      ]);

    const activities = [
      ...recentBackups.map((backup) => ({
        id: backup.id,
        type: 'backup' as const,
        description: `Backup ${backup.backupType} de ${backup.database?.databaseName || 'N/A'} en ${backup.database?.server?.name || 'N/A'}`,
        timestamp: backup.createdAt.toISOString(),
        status:
          backup.status === 'success'
            ? ('success' as const)
            : backup.status === 'failed'
              ? ('error' as const)
              : ('warning' as const),
      })),
      ...recentHealthChecks.map((health) => ({
        id: health.id,
        type: 'health_check' as const,
        description: `Health check de ${health.database?.databaseName || 'N/A'} en ${health.database?.server?.name || 'N/A'}`,
        timestamp: health.createdAt.toISOString(),
        status:
          health.status === 'healthy'
            ? ('success' as const)
            : health.status === 'critical'
              ? ('error' as const)
              : ('warning' as const),
      })),
      ...recentAlerts.map((alert) => ({
        id: alert.id,
        type: 'alert' as const,
        description: alert.message,
        timestamp: alert.createdAt.toISOString(),
        status:
          alert.severity === 'critical' || alert.severity === 'high'
            ? ('error' as const)
            : ('warning' as const),
      })),
    ];

    return activities
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, limit);
  }
}
