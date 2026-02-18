import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { NetcupModule } from '../netcup/netcup.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { SnapshotSchedulerService } from './snapshot-scheduler.service';
import { SnapshotExecutionService } from './snapshot-execution.service';

@Module({
  imports: [PrismaModule, NetcupModule, AuditLogModule],
  providers: [SnapshotSchedulerService, SnapshotExecutionService],
  exports: [SnapshotSchedulerService, SnapshotExecutionService],
})
export class SnapshotExecutionModule {}
