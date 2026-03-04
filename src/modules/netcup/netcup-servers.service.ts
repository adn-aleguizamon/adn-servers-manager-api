import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NetcupApiService } from './netcup-api.service';
import { NetcupServer, NetcupTask } from './types/netcup.types';

interface ServersCache {
  data: NetcupServer[];
  timestamp: number;
}

@Injectable()
export class NetcupServersService {
  private readonly logger = new Logger(NetcupServersService.name);
  private serversCache: ServersCache | null = null;
  private readonly CACHE_TTL = 60 * 1000;
  private readonly pollIntervalMs: number;
  private readonly serverTimeoutMs: number;

  constructor(
    private readonly api: NetcupApiService,
    private readonly configService: ConfigService,
  ) {
    const pollIntervalSeconds = this.configService.get<number>(
      'netcup.pollIntervalSeconds',
      10,
    );
    const serverTimeoutMinutes = this.configService.get<number>(
      'netcup.serverTimeoutMinutes',
      5,
    );

    this.pollIntervalMs = pollIntervalSeconds * 1000;
    this.serverTimeoutMs = serverTimeoutMinutes * 60 * 1000;
  }

  async listServers(forceRefresh = false): Promise<NetcupServer[]> {
    if (
      !forceRefresh &&
      this.serversCache &&
      Date.now() - this.serversCache.timestamp < this.CACHE_TTL
    ) {
      this.logger.debug('Retornando lista de servidores desde cache');
      return this.serversCache.data;
    }

    this.logger.debug('Obteniendo lista de servidores de Netcup API');
    const servers = await this.api.get<NetcupServer[]>('/servers');

    this.serversCache = { data: servers, timestamp: Date.now() };

    this.logger.debug(`${servers.length} servidores obtenidos de Netcup`);
    return servers;
  }

  invalidateCache(): void {
    this.logger.debug('Cache de servidores invalidado');
    this.serversCache = null;
  }

  async getServer(serverId: number): Promise<NetcupServer> {
    this.logger.debug(`Obteniendo detalle del servidor ${serverId}`);
    const server = await this.api.get<NetcupServer>(`/servers/${serverId}`);
    return server;
  }

  async getServerState(serverId: number): Promise<string> {
    this.logger.debug(`Obteniendo estado del servidor ${serverId}`);
    const server = await this.getServer(serverId);
    const state = server.serverLiveInfo?.state || 'unknown';
    this.logger.debug(`Servidor ${serverId} está en estado: ${state}`);
    return state;
  }

  async stopServer(serverId: number): Promise<NetcupTask> {
    this.logger.log(`Apagando servidor ${serverId}`);
    const task = await this.api.patch<NetcupTask>(`/servers/${serverId}`, {
      state: 'OFF',
    });
    this.logger.log(`Servidor ${serverId} apagándose. Task UUID: ${task.uuid}`);
    return task;
  }

  async startServer(serverId: number): Promise<NetcupTask> {
    this.logger.log(`Encendiendo servidor ${serverId}`);
    const task = await this.api.patch<NetcupTask>(`/servers/${serverId}`, {
      state: 'ON',
    });
    this.logger.log(
      `Servidor ${serverId} encendiéndose. Task UUID: ${task.uuid}`,
    );
    return task;
  }

  async waitForState(
    serverId: number,
    targetState: string,
    timeoutMs?: number,
  ): Promise<void> {
    const timeout = timeoutMs || this.serverTimeoutMs;
    const startTime = Date.now();

    this.logger.log(
      `Esperando que servidor ${serverId} alcance estado '${targetState}' (timeout: ${timeout / 1000}s)`,
    );

    while (Date.now() - startTime < timeout) {
      const currentState = await this.getServerState(serverId);

      if (currentState.toLowerCase() === targetState.toLowerCase()) {
        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
        this.logger.log(
          `Servidor ${serverId} alcanzó estado '${targetState}' en ${elapsedTime}s`,
        );
        return;
      }

      this.logger.debug(
        `Servidor ${serverId} en estado '${currentState}', esperando '${targetState}'`,
      );

      await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
    }

    const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
    throw new Error(
      `Timeout esperando estado '${targetState}' del servidor ${serverId} después de ${elapsedTime}s`,
    );
  }
}
