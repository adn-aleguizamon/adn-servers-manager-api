import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PrismaModule } from '../../database/prisma.module';
import { NetcupApiService } from './netcup-api.service';
import { NetcupAuthService } from './netcup-auth.service';

@Module({
  imports: [HttpModule, PrismaModule],
  providers: [NetcupApiService, NetcupAuthService],
  exports: [NetcupApiService, NetcupAuthService],
})
export class NetcupModule {}
