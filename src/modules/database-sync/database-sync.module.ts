import { Module } from '@nestjs/common';
import { DatabaseSyncService } from './database-sync.service';
import { DatabaseSyncController } from './database-sync.controller';
import { DatabaseSyncScheduler } from './database-sync.scheduler';
import { PrismaModule } from '../../database/prisma.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { HttpModule } from '@nestjs/axios';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    PrismaModule,
    EventEmitterModule.forRoot(),
    HttpModule,
    CryptoModule,
    AuthModule,
  ],
  controllers: [DatabaseSyncController],
  providers: [DatabaseSyncService, DatabaseSyncScheduler],
  exports: [DatabaseSyncService],
})
export class DatabaseSyncModule {}
