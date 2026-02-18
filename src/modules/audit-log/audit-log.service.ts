import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

interface CreateAuditLogDto {
  userEmail?: string;
  userId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  changes?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(data: CreateAuditLogDto): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userEmail: data.userEmail,
          userId: data.userId,
          action: data.action,
          entityType: data.entityType,
          entityId: data.entityId,
          changes: data.changes || {},
          ipAddress: data.ipAddress,
          userAgent: data.userAgent,
        },
      });

      this.logger.debug(`Audit log created: ${data.action}`);
    } catch (error) {
      this.logger.error('Error creating audit log', error);
    }
  }

  async logNetcupAuthConnected(
    userEmail: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.log({
      userEmail,
      action: 'netcup.auth.connected',
      entityType: 'netcup_auth',
      ipAddress,
    });
  }

  async logNetcupAuthRefreshed(userEmail?: string): Promise<void> {
    await this.log({
      userEmail,
      action: 'netcup.auth.refreshed',
      entityType: 'netcup_auth',
    });
  }

  async logNetcupAuthRevoked(
    userEmail: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.log({
      userEmail,
      action: 'netcup.auth.revoked',
      entityType: 'netcup_auth',
      ipAddress,
    });
  }

  async logNetcupAuthFailed(userEmail?: string, error?: string): Promise<void> {
    await this.log({
      userEmail,
      action: 'netcup.auth.failed',
      entityType: 'netcup_auth',
      changes: { error },
    });
  }
}
