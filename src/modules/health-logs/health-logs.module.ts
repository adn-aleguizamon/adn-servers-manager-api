import { Module } from '@nestjs/common';
import { HealthLogsService } from './health-logs.service';
import { HealthLogsController } from './health-logs.controller';
import { PrismaModule } from '../../database/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [HealthLogsController],
  providers: [HealthLogsService],
  exports: [HealthLogsService],
})
export class HealthLogsModule {}
