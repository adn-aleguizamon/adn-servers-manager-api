import { Module } from '@nestjs/common';
import { BackupLogsService } from './backup-logs.service';
import { BackupLogsController } from './backup-logs.controller';
import { PrismaModule } from '../../database/prisma.module';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [BackupLogsController],
  providers: [BackupLogsService, ApiKeyGuard],
  exports: [BackupLogsService],
})
export class BackupLogsModule {}
