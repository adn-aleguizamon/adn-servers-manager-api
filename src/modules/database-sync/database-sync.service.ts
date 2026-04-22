import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SyncProgress } from './dto/sync-progress.dto';
import { EncryptionService } from '../../common/crypto/encryption.service';
import * as crypto from 'crypto';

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
    providedSyncId?: string,
    serverId?: string,
  ): Promise<SyncProgress> {
    const syncId = providedSyncId || this.generateSyncId();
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

    this.logger.log(`Starting database sync (${triggeredBy}): ${syncId}${serverId ? ` for server ${serverId}` : ''}`);
    this.emitProgress(progress);

    try {
      const where: any = {
        status: 'active',
        enabled: true,
      };
      
      if (serverId) {
        where.id = serverId;
      }

      const adnServers = await this.prisma.server.findMany({ where });

      progress.totalServers = adnServers.length;
      this.emitProgress(progress);

      for (const server of adnServers) {
        try {
          progress.currentServer = server.name;
          this.logger.debug(`Starting sync for server: ${server.name} (${progress.processedServers + 1}/${progress.totalServers})`);
          await this.syncServer(server, progress);
          progress.processedServers++;
          this.logger.debug(`Completed sync for server: ${server.name} (${progress.processedServers}/${progress.totalServers})`);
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

    if (!server.agentPort || !server.agentApiKey) {
      throw new Error(`Server ${server.name} does not have agent configuration`);
    }

    const agentUrl = `http://${server.ipAddress}:${server.agentPort}`;
    this.logger.debug(`Connecting to agent: ${agentUrl}/api/mariadb/discover`);
    
    try {
      const response = await firstValueFrom(
        this.httpService.get(`${agentUrl}/api/mariadb/discover`, {
          headers: {
            Authorization: `Bearer ${server.agentApiKey}`,
          },
          timeout: 60000,
        }),
      );

      const discoveryData = response.data;
      this.logger.debug(`Discovered ${discoveryData.mariadbContainers?.length || 0} containers`);

      // Calcular total de bases de datos descubiertas ANTES de procesar
      const totalDatabases = discoveryData.mariadbContainers.reduce((sum, container) => {
        return sum + (container.databases?.length || 0);
      }, 0);
      progress.totalDatabases = totalDatabases;
      this.logger.debug(`Total databases discovered: ${totalDatabases}`);

      const totalContainers = discoveryData.mariadbContainers.length;
      let processedContainers = 0;
      
      for (const container of discoveryData.mariadbContainers) {
        await this.syncDatabaseServer(server, container, progress);
        processedContainers++;
        
        // Calcular progreso parcial dentro del servidor actual
        const serverProgress = processedContainers / totalContainers;
        const currentServerIndex = progress.processedServers;
        const totalProgress = (currentServerIndex + serverProgress) / progress.totalServers;
        
        // Emitir progreso cada 5 contenedores o al final
        if (processedContainers % 5 === 0 || processedContainers === totalContainers) {
          this.logger.debug(`Processed ${processedContainers}/${totalContainers} containers - Server progress: ${Math.round(totalProgress * 100)}%`);
          this.emitProgress(progress);
        }
      }
      
      this.logger.debug(`Finished syncing all containers for server: ${server.name}`);
    } catch (error) {
      if (error.response) {
        this.logger.error(`Agent returned error ${error.response.status}: ${JSON.stringify(error.response.data)}`);
      } else if (error.request) {
        this.logger.error(`No response from agent: ${error.message}`);
      } else {
        this.logger.error(`Error setting up request: ${error.message}`);
      }
      throw error;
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
          apiKey: this.generateApiKey(),
          status: containerData.status === 'running' ? 'active' : 'inactive',
          metadata: {
            mariadbVersion: containerData.mariadbVersion,
            dockerContainerId: containerData.containerId,
          },
        },
      });
      this.logger.log(`Created database server ${dbServer.name} with API Key`);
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
    }

    await this.syncDatabases(dbServer, containerData.databases, progress);
    this.logger.debug(`Finished syncing container: ${containerData.containerName}`);
  }

  private async syncDatabases(
    dbServer: any,
    discoveredDatabases: any[],
    progress: SyncProgress,
  ): Promise<void> {
    this.logger.debug(`Starting syncDatabases for ${dbServer.name} with ${discoveredDatabases.length} databases`);
    const discoveredNames = discoveredDatabases.map((db) => db.databaseName);

    const existingDatabases = await this.prisma.database.findMany({
      where: {
        serverId: dbServer.id,
      },
    });
    
    // Identificar bases de datos a desactivar (ya se contaron en el total)
    const databasesToDeactivate = existingDatabases.filter(
      (db) => !discoveredNames.includes(db.databaseName) && db.deletedAt === null,
    );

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
        this.emitProgress(progress);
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
        this.emitProgress(progress);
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
        this.emitProgress(progress);
      }
    }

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
      this.emitProgress(progress);
    }
    
    this.logger.debug(`Finished syncDatabases for ${dbServer.name}`);
  }

  private emitProgress(progress: SyncProgress): void {
    this.logger.debug(`Emitting progress: ${progress.processedServers}/${progress.totalServers} - Status: ${progress.status}`);
    // Crear una copia serializable para evitar problemas con referencias
    const serializableProgress = {
      ...progress,
      startedAt: progress.startedAt instanceof Date ? progress.startedAt.toISOString() : progress.startedAt,
      completedAt: progress.completedAt instanceof Date ? progress.completedAt.toISOString() : progress.completedAt,
    };
    this.eventEmitter.emit('database-sync.progress', serializableProgress);
  }

  private generateSyncId(): string {
    return `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateApiKey(): string {
    return `sk_live_${crypto.randomBytes(32).toString('hex')}`;
  }
}
