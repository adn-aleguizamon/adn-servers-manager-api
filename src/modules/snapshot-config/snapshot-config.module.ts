import { Module, forwardRef } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { NetcupModule } from '../netcup/netcup.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { SnapshotExecutionModule } from '../snapshot-execution/snapshot-execution.module';
import { SnapshotConfigController } from './snapshot-config.controller';
import { SnapshotConfigService } from './snapshot-config.service';

@Module({
  imports: [
    PrismaModule,
    NetcupModule,
    AuditLogModule,
    forwardRef(() => SnapshotExecutionModule),
  ],
  controllers: [SnapshotConfigController],
  providers: [SnapshotConfigService],
  exports: [SnapshotConfigService],
})
export class SnapshotConfigModule {}
