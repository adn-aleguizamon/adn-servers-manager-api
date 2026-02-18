import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../../database/prisma.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NetcupApiService } from './netcup-api.service';
import { NetcupAuthService } from './netcup-auth.service';
import { NetcupAuthController } from './netcup-auth.controller';

@Module({
  imports: [HttpModule, JwtModule, PrismaModule, AuditLogModule],
  controllers: [NetcupAuthController],
  providers: [NetcupApiService, NetcupAuthService],
  exports: [NetcupApiService, NetcupAuthService],
})
export class NetcupModule {}
