import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SyncProgress } from './dto/sync-progress.dto';
import { EncryptionService } from '../../common/crypto/encryption.service';

@Injectable()
export class DatabaseSyncService {
  private readonly logger = new Logger(DatabaseSyncService.name);

  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private httpService: HttpService,
    private encryptionService: EncryptionService,
  ) {}

  async syncAll(
    triggeredBy: 'scheduler' | 'manual' = 'scheduler',
  ): Promise<SyncProgress> {
    const syncId = this.generateSyncId();
    const progress: SyncProgress = {
      syncId,
      status: 'running',
      totalServers: 0,
      processedServers: 0,
      totalDatabases: 0,
      createdDatabases: 0,
      updatedDatabases: 0,
      deactivatedDatabases: 0,
      reactivatedDatabases: 0,
      errors: [],
      startedAt: new Date(),
    };

    this.logger.log(`Starting database sync (${triggeredBy}): ${syncId}`);
    this.emitProgress(progress);

    try {
      const adnServers = await this.prisma.server.findMany({
        where: {
          status: 'active',
          enabled: true,
        },
      });

      progress.totalServers = adnServers.length;
      this.emitProgress(progress);

      for (const server of adnServers) {
        try {
          progress.currentServer = server.name;
          this.emitProgress(progress);
          await this.syncServer(server, progress);
          progress.processedServers++;
          this.emitProgress(progress);
        } catch (error) {
          this.logger.error(`Error syncing server ${server.id}:`, error);
          progress.errors.push(
            `Server ${server.name}: ${error instanceof Error ? error.message : 'Unknown error'}`,
          );
          this.emitProgress(progress);
        }
      }

      progress.status = 'completed';
      progress.completedAt = new Date();
      this.emitProgress(progress);

      this.logger.log(`Database sync completed: ${syncId}`);
      return progress;
    } catch (error) {
      this.logger.error('Database sync failed:', error);
      progress.status = 'failed';
      progress.completedAt = new Date();
      progress.errors.push(
        error instanceof Error ? error.message : 'Unknown error',
      );
      this.emitProgress(progress);
      throw error;
    }
  }

  private async syncServer(server: any, progress: SyncProgress): Promise<void> {
    this.logger.log(`Syncing server: ${server.name}`);

    const agentUrl = `http://${server.ipAddress}:${server.agentPort}`;
    const response = await firstValueFrom(
      this.httpService.get(`${agentUrl}/api/mariadb/discover`, {
        headers: {
          'X-API-Key': server.agentApiKey,
        },
        timeout: 60000,
      }),
    );

    const discoveryData = response.data;

    for (const container of discoveryData.mariadbContainers) {
      await this.syncDatabaseServer(server, container, progress);
    }
  }

  private async syncDatabaseServer(
    adnServer: any,
    containerData: any,
    progress: SyncProgress,
  ): Promise<void> {
    let dbServer = await this.prisma.databaseServer.findFirst({
      where: {
        containerId: adnServer.id,
        name: containerData.containerName,
      },
    });

    if (!dbServer) {
      dbServer = await this.prisma.databaseServer.create({
        data: {
          name: containerData.containerName,
          description: `MariaDB Server - ${containerData.containerName}`,
          engine: 'mariadb',
          host: adnServer.ipAddress,
          port: containerData.port,
          username: 'root',
          password: this.encryptionService.encrypt(containerData.rootPassword),
          sslEnabled: false,
          containerId: adnServer.id,
          monitoringEnabled: true,
          backupEnabled: true,
          monitoringMethod: 'passive',
          status: containerData.status === 'running' ? 'active' : 'inactive',
          metadata: {
            mariadbVersion: containerData.mariadbVersion,
            dockerContainerId: containerData.containerId,
          },
        },
      });
      this.logger.log(`Created DatabaseServer: ${dbServer.name}`);
    } else {
      dbServer = await this.prisma.databaseServer.update({
        where: { id: dbServer.id },
        data: {
          status: containerData.status === 'running' ? 'active' : 'inactive',
          port: containerData.port,
          metadata: {
            mariadbVersion: containerData.mariadbVersion,
            dockerContainerId: containerData.containerId,
          },
          updatedAt: new Date(),
        },
      });
      this.logger.log(`Updated DatabaseServer: ${dbServer.name}`);
    }

    await this.syncDatabases(dbServer, containerData.databases, progress);
  }

  private async syncDatabases(
    dbServer: any,
    discoveredDatabases: any[],
    progress: SyncProgress,
  ): Promise<void> {
    const discoveredNames = discoveredDatabases.map((db) => db.databaseName);

    const existingDatabases = await this.prisma.database.findMany({
      where: {
        serverId: dbServer.id,
      },
    });

    for (const dbData of discoveredDatabases) {
      const existing = existingDatabases.find(
        (db) => db.databaseName === dbData.databaseName,
      );

      if (!existing) {
        await this.prisma.database.create({
          data: {
            serverId: dbServer.id,
            databaseName: dbData.databaseName,
            charset: dbData.charset,
            collation: dbData.collation,
            sizeBytes: BigInt(dbData.sizeBytes),
            tableCount: dbData.tableCount,
            monitoringEnabled: true,
            backupEnabled: true,
            status: 'active',
            healthStatus: 'unknown',
          },
        });
        progress.createdDatabases++;
        progress.totalDatabases++;
        this.logger.log(`Created Database: ${dbData.databaseName}`);
      } else if (existing.deletedAt !== null) {
        await this.prisma.database.update({
          where: { id: existing.id },
          data: {
            deletedAt: null,
            status: 'active',
            sizeBytes: BigInt(dbData.sizeBytes),
            tableCount: dbData.tableCount,
            updatedAt: new Date(),
          },
        });
        progress.reactivatedDatabases++;
        this.logger.log(`Reactivated Database: ${dbData.databaseName}`);
      } else {
        await this.prisma.database.update({
          where: { id: existing.id },
          data: {
            sizeBytes: BigInt(dbData.sizeBytes),
            tableCount: dbData.tableCount,
            charset: dbData.charset,
            collation: dbData.collation,
            updatedAt: new Date(),
          },
        });
        progress.updatedDatabases++;
        this.logger.log(`Updated Database: ${dbData.databaseName}`);
      }
    }

    const databasesToDeactivate = existingDatabases.filter(
      (db) =>
        !discoveredNames.includes(db.databaseName) && db.deletedAt === null,
    );

    for (const db of databasesToDeactivate) {
      await this.prisma.database.update({
        where: { id: db.id },
        data: {
          deletedAt: new Date(),
          status: 'inactive',
          updatedAt: new Date(),
        },
      });
      progress.deactivatedDatabases++;
      this.logger.log(`Deactivated Database: ${db.databaseName}`);
    }
  }

  private emitProgress(progress: SyncProgress): void {
    this.eventEmitter.emit('database-sync.progress', progress);
  }

  private generateSyncId(): string {
    return `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
