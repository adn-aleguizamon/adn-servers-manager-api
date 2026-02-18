import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { NetcupModule } from '../netcup/netcup.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { SnapshotSchedulerService } from './snapshot-scheduler.service';
import { SnapshotExecutionService } from './snapshot-execution.service';
import { SnapshotMonitorService } from './snapshot-monitor.service';
import { SnapshotExecutionController } from './snapshot-execution.controller';

@Module({
  imports: [PrismaModule, NetcupModule, AuditLogModule, AuthModule],
  controllers: [SnapshotExecutionController],
  providers: [
    SnapshotSchedulerService,
    SnapshotExecutionService,
    SnapshotMonitorService,
  ],
  exports: [
    SnapshotSchedulerService,
    SnapshotExecutionService,
    SnapshotMonitorService,
  ],
})
export class SnapshotExecutionModule {}
