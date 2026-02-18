import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateAuditLogDto, AuditLogQueryDto } from './dto';
import { Request } from 'express';

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateAuditLogDto): Promise<void> {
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

  async findAll(query: AuditLogQueryDto) {
    const {
      page = 1,
      limit = 50,
      action,
      entityType,
      userEmail,
      from,
      to,
    } = query;
    const skip = (page - 1) * limit;

    interface WhereClause {
      action?: string;
      entityType?: string;
      userEmail?: string;
      createdAt?: {
        gte?: Date;
        lte?: Date;
      };
    }

    const where: WhereClause = {};

    if (action) {
      where.action = action;
    }

    if (entityType) {
      where.entityType = entityType;
    }

    if (userEmail) {
      where.userEmail = userEmail;
    }

    if (from || to) {
      where.createdAt = {};
      if (from) {
        where.createdAt.gte = new Date(from);
      }
      if (to) {
        where.createdAt.lte = new Date(to);
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          userEmail: true,
          action: true,
          entityType: true,
          entityId: true,
          changes: true,
          ipAddress: true,
          createdAt: true,
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data,
      meta: {
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  }

  extractRequestContext(request: Request): {
    ipAddress: string;
    userAgent: string;
  } {
    return {
      ipAddress:
        request.ip ||
        (request.headers['x-forwarded-for'] as string) ||
        'unknown',
      userAgent: request.headers['user-agent'] || 'unknown',
    };
  }

  async logNetcupAuthConnected(
    userEmail: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.create({
      userEmail,
      action: 'netcup.auth.connected',
      entityType: 'netcup_auth',
      ipAddress,
    });
  }

  async logNetcupAuthRefreshed(userEmail?: string): Promise<void> {
    await this.create({
      userEmail,
      action: 'netcup.auth.refreshed',
      entityType: 'netcup_auth',
    });
  }

  async logNetcupAuthRevoked(
    userEmail: string,
    ipAddress?: string,
  ): Promise<void> {
    await this.create({
      userEmail,
      action: 'netcup.auth.revoked',
      entityType: 'netcup_auth',
      ipAddress,
    });
  }

  async logNetcupAuthFailed(userEmail?: string, error?: string): Promise<void> {
    await this.create({
      userEmail,
      action: 'netcup.auth.failed',
      entityType: 'netcup_auth',
      changes: { error },
    });
  }
}
