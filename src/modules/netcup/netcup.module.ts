import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../../database/prisma.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NetcupApiService } from './netcup-api.service';
import { NetcupAuthService } from './netcup-auth.service';
import { NetcupServersService } from './netcup-servers.service';
import { NetcupSnapshotsService } from './netcup-snapshots.service';
import { NetcupAuthController } from './netcup-auth.controller';

@Module({
  imports: [HttpModule, JwtModule, PrismaModule, AuditLogModule],
  controllers: [NetcupAuthController],
  providers: [
    NetcupApiService,
    NetcupAuthService,
    NetcupServersService,
    NetcupSnapshotsService,
  ],
  exports: [
    NetcupApiService,
    NetcupAuthService,
    NetcupServersService,
    NetcupSnapshotsService,
  ],
})
export class NetcupModule {}
