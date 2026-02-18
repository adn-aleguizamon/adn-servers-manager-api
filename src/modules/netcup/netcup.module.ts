import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../../database/prisma.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NetcupApiService } from './netcup-api.service';
import { NetcupAuthService } from './netcup-auth.service';
import { NetcupServersService } from './netcup-servers.service';
import { NetcupSnapshotsService } from './netcup-snapshots.service';
import { NetcupTasksService } from './netcup-tasks.service';
import { NetcupAuthController } from './netcup-auth.controller';
import { NetcupProxyController } from './netcup-proxy.controller';

@Module({
  imports: [HttpModule, JwtModule, PrismaModule, AuditLogModule],
  controllers: [NetcupAuthController, NetcupProxyController],
  providers: [
    NetcupApiService,
    NetcupAuthService,
    NetcupServersService,
    NetcupSnapshotsService,
    NetcupTasksService,
  ],
  exports: [
    NetcupApiService,
    NetcupAuthService,
    NetcupServersService,
    NetcupSnapshotsService,
    NetcupTasksService,
  ],
})
export class NetcupModule {}
