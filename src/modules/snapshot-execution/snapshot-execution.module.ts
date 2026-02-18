import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { SnapshotSchedulerService } from './snapshot-scheduler.service';
import { SnapshotExecutionService } from './snapshot-execution.service';

@Module({
  imports: [PrismaModule],
  providers: [SnapshotSchedulerService, SnapshotExecutionService],
  exports: [SnapshotSchedulerService, SnapshotExecutionService],
})
export class SnapshotExecutionModule {}
