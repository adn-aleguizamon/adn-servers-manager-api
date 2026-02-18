import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NetcupApiService } from './netcup-api.service';
import { NetcupTask } from './types/netcup.types';

@Injectable()
export class NetcupTasksService {
  private readonly logger = new Logger(NetcupTasksService.name);

  constructor(
    private readonly api: NetcupApiService,
    private readonly configService: ConfigService,
  ) {}

  async getTask(uuid: string): Promise<NetcupTask> {
    this.logger.debug(`Getting task ${uuid}`);
    return this.api.get<NetcupTask>(`/tasks/${uuid}`);
  }

  async waitForTask(
    uuid: string,
    timeoutMs?: number,
    onProgress?: (task: NetcupTask) => void,
  ): Promise<NetcupTask> {
    const timeout =
      timeoutMs ||
      this.configService.get<number>('netcup.taskTimeoutMinutes') * 60 * 1000;
    const pollInterval =
      this.configService.get<number>('netcup.pollIntervalSeconds') * 1000;
    const startTime = Date.now();

    this.logger.log(
      `Waiting for task ${uuid} (timeout: ${timeout / 1000}s, poll interval: ${pollInterval / 1000}s)`,
    );

    let consecutiveErrors = 0;
    const maxConsecutiveErrors = 3;

    while (Date.now() - startTime < timeout) {
      try {
        const task = await this.getTask(uuid);

        consecutiveErrors = 0;

        this.logger.debug(
          `Task ${uuid} - State: ${task.state}, Progress: ${task.progress}%`,
        );

        if (onProgress) {
          onProgress(task);
        }

        const normalizedState = task.state?.toLowerCase();

        if (['completed', 'finished', 'done'].includes(normalizedState)) {
          const duration = ((Date.now() - startTime) / 1000).toFixed(2);
          this.logger.log(
            `Task ${uuid} completed successfully in ${duration}s`,
          );
          return task;
        }

        if (['failed', 'error'].includes(normalizedState)) {
          const errorMsg = task.message || 'Sin detalle';
          this.logger.error(`Task ${uuid} failed: ${errorMsg}`);
          throw new Error(`Tarea Netcup ${uuid} falló: ${errorMsg}`);
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);

        if (errorMessage.includes('Tarea Netcup')) {
          throw error;
        }

        consecutiveErrors++;
        this.logger.warn(
          `Network error polling task ${uuid} (attempt ${consecutiveErrors}/${maxConsecutiveErrors}): ${errorMessage}`,
        );

        if (consecutiveErrors >= maxConsecutiveErrors) {
          this.logger.error(
            `Task ${uuid} - Max consecutive network errors reached`,
          );
          throw new Error(
            `Error de red al monitorear tarea ${uuid} después de ${maxConsecutiveErrors} intentos`,
          );
        }
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }

    const timeoutSeconds = timeout / 1000;
    this.logger.error(`Task ${uuid} - Timeout after ${timeoutSeconds}s`);
    throw new Error(
      `Timeout (${timeoutSeconds}s) esperando tarea Netcup ${uuid}`,
    );
  }
}
