import { Injectable, Logger } from '@nestjs/common';
import { NetcupApiService } from './netcup-api.service';
import {
  NetcupSnapshot,
  DryRunResult,
  NetcupTask,
} from './types/netcup.types';

@Injectable()
export class NetcupSnapshotsService {
  private readonly logger = new Logger(NetcupSnapshotsService.name);

  constructor(private readonly api: NetcupApiService) {}

  async listSnapshots(serverId: number): Promise<NetcupSnapshot[]> {
    this.logger.debug(`Listando snapshots del servidor ${serverId}`);
    const snapshots = await this.api.get<NetcupSnapshot[]>(
      `/servers/${serverId}/snapshots`,
    );
    this.logger.debug(
      `${snapshots.length} snapshots encontrados para servidor ${serverId}`,
    );
    return snapshots;
  }

  async getSnapshot(serverId: number, name: string): Promise<NetcupSnapshot> {
    this.logger.debug(
      `Obteniendo detalle del snapshot '${name}' del servidor ${serverId}`,
    );
    const snapshot = await this.api.get<NetcupSnapshot>(
      `/servers/${serverId}/snapshots/${name}`,
    );
    return snapshot;
  }

  async dryRun(
    serverId: number,
    diskName: string,
    onlineSnapshot: boolean,
  ): Promise<DryRunResult> {
    this.logger.log(
      `Ejecutando dryrun para servidor ${serverId}: disk=${diskName}, online=${onlineSnapshot}`,
    );

    try {
      const errors = await this.api.post<any[]>(
        `/servers/${serverId}/snapshots:dryrun`,
        {
          diskName,
          onlineSnapshot,
        },
      );

      const result: DryRunResult = { errors };

      if (errors.length === 0) {
        this.logger.log(
          `Dryrun exitoso para servidor ${serverId}: snapshot puede crearse`,
        );
      } else {
        this.logger.log(
          `Dryrun falló para servidor ${serverId}: ${JSON.stringify(errors)}`,
        );
      }

      return result;
    } catch (error) {
      const axiosError = error as {
        response?: { status: number; data?: any };
      };

      if (axiosError?.response?.status === 400) {
        const responseData = axiosError.response.data;
        if (Array.isArray(responseData)) {
          this.logger.log(
            `Dryrun retornó errores de validación para servidor ${serverId}: ${JSON.stringify(responseData)}`,
          );
          return { errors: responseData };
        }
      }

      throw error;
    }
  }

  async createSnapshot(
    serverId: number,
    name: string,
    description: string,
    diskName: string,
    onlineSnapshot: boolean,
  ): Promise<NetcupTask> {
    this.logger.log(
      `Creando snapshot '${name}' para servidor ${serverId}: disk=${diskName}, online=${onlineSnapshot}`,
    );

    // Para snapshots online, Netcup requiere que NO se seleccione ningún disco
    const payload: any = {
      name,
      description,
      onlineSnapshot,
    };

    // Solo incluir diskName si NO es un snapshot online
    if (!onlineSnapshot && diskName) {
      payload.diskName = diskName;
    }

    const task = await this.api.post<NetcupTask>(
      `/servers/${serverId}/snapshots`,
      payload,
    );

    this.logger.log(
      `Snapshot '${name}' iniciado para servidor ${serverId}. Task UUID: ${task.uuid}, Estado: ${task.state}`,
    );

    return task;
  }

  async deleteSnapshot(serverId: number, name: string): Promise<void> {
    this.logger.log(`Eliminando snapshot '${name}' del servidor ${serverId}`);

    await this.api.delete(`/servers/${serverId}/snapshots/${name}`);

    this.logger.log(`Snapshot '${name}' eliminado del servidor ${serverId}`);
  }
}
