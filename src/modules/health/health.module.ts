import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { DatabaseHealthIndicator } from './indicators/database.health';
import { NetcupApiHealthIndicator } from './indicators/netcup-api.health';
import { SchedulerHealthIndicator } from './indicators/scheduler.health';
import { PrismaModule } from '../../database/prisma.module';

@Module({
  imports: [TerminusModule, PrismaModule],
  controllers: [HealthController],
  providers: [
    DatabaseHealthIndicator,
    NetcupApiHealthIndicator,
    SchedulerHealthIndicator,
  ],
})
export class HealthModule {}
