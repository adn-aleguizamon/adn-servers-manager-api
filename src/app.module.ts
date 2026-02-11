import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import netcupConfig from './config/netcup.config';
import ssoConfig from './config/sso.config';
import { PrismaModule } from './database/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { NetcupModule } from './modules/netcup/netcup.module';
import { SnapshotConfigModule } from './modules/snapshot-config/snapshot-config.module';
import { SnapshotExecutionModule } from './modules/snapshot-execution/snapshot-execution.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, netcupConfig, ssoConfig],
    }),
    PrismaModule,
    AuthModule,
    NetcupModule,
    SnapshotConfigModule,
    SnapshotExecutionModule,
    AuditLogModule,
    HealthModule,
  ],
})
export class AppModule {}
