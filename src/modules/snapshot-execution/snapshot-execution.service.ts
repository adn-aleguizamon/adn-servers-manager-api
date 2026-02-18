import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SnapshotExecutionService {
  private readonly logger = new Logger(SnapshotExecutionService.name);

  execute(configId: string): void {
    this.logger.log(
      `SnapshotExecutionService.execute() llamado para config ${configId}`,
    );
    this.logger.warn(
      'Este es un stub. La implementación completa se hará en un issue posterior.',
    );
  }
}
