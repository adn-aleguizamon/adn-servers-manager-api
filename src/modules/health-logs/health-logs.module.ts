import { Module } from '@nestjs/common';
import { HealthLogsService } from './health-logs.service';
import { HealthLogsController } from './health-logs.controller';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [HealthLogsController],
  providers: [HealthLogsService],
  exports: [HealthLogsService],
})
export class HealthLogsModule {}
