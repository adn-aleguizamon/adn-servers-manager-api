import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import netcupConfig from './config/netcup.config';
import ssoConfig from './config/sso.config';
import devConfig from './config/dev.config';
import { PrismaModule } from './database/prisma.module';
import { CryptoModule } from './common/crypto/crypto.module';
import { AuthModule } from './modules/auth/auth.module';
import { NetcupModule } from './modules/netcup/netcup.module';
import { SnapshotConfigModule } from './modules/snapshot-config/snapshot-config.module';
import { SnapshotExecutionModule } from './modules/snapshot-execution/snapshot-execution.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { HealthModule } from './modules/health/health.module';
import { AuditLogInterceptor } from './common/interceptors/audit-log.interceptor';
import { ServersModule } from './modules/servers/servers.module';
import { MariadbTemplatesModule } from './modules/mariadb-templates/mariadb-templates.module';
import { ContainerCreationModule } from './modules/container-creation/container-creation.module';
import { DatabaseServersModule } from './modules/database-servers/database-servers.module';
import { DatabasesModule } from './modules/databases/databases.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { DatabaseSyncModule } from './modules/database-sync/database-sync.module';
import { BackupLogsModule } from './modules/backup-logs/backup-logs.module';
import { HealthLogsModule } from './modules/health-logs/health-logs.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { BullModule } from '@nestjs/bull';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, netcupConfig, ssoConfig, devConfig],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.THROTTLE_TTL) || 60,
        limit: parseInt(process.env.THROTTLE_LIMIT) || 100,
      },
    ]),
    BullModule.forRoot({
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD,
      },
    }),
    PrismaModule,
    CryptoModule,
    AuthModule,
    NetcupModule,
    SnapshotConfigModule,
    SnapshotExecutionModule,
    AuditLogModule,
    HealthModule,
    ServersModule,
    MariadbTemplatesModule,
    ContainerCreationModule,
    DatabaseServersModule,
    DatabasesModule,
    AlertsModule,
    DatabaseSyncModule,
    BackupLogsModule,
    HealthLogsModule,
    InventoryModule,
    DashboardModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor,
    },
  ],
})
export class AppModule {}
