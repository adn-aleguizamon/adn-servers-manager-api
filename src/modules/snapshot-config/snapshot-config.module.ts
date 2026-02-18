import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { NetcupModule } from '../netcup/netcup.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { SnapshotConfigController } from './snapshot-config.controller';
import { SnapshotConfigService } from './snapshot-config.service';

@Module({
  imports: [PrismaModule, NetcupModule, AuditLogModule],
  controllers: [SnapshotConfigController],
  providers: [SnapshotConfigService],
  exports: [SnapshotConfigService],
})
export class SnapshotConfigModule {}
