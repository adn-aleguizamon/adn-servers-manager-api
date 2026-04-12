import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { QueryAlertsDto } from './dto/query-alerts.dto';

@Injectable()
export class AlertsService {
  constructor(private prisma: PrismaService) {}

  async create(createDto: CreateAlertDto) {
    return this.prisma.alert.create({
      data: createDto,
      include: {
        database: {
          select: { id: true, databaseName: true },
        },
        server: {
          select: { id: true, name: true },
        },
      },
    });
  }

  async findAll(query: QueryAlertsDto) {
    const { page = 1, limit = 20, type, severity, status } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (type) where.type = type;
    if (severity) where.severity = severity;
    if (status) where.status = status;

    const [data, total] = await Promise.all([
      this.prisma.alert.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          database: { select: { id: true, databaseName: true } },
          server: { select: { id: true, name: true } },
        },
      }),
      this.prisma.alert.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async acknowledge(id: string, userId: string) {
    return this.prisma.alert.update({
      where: { id },
      data: {
        status: 'acknowledged',
        viewedAt: new Date(),
        viewedBy: userId,
      },
    });
  }

  async resolve(id: string, userId: string) {
    return this.prisma.alert.update({
      where: { id },
      data: {
        status: 'resolved',
        resolvedAt: new Date(),
        resolvedBy: userId,
      },
    });
  }

  async getStatistics() {
    const [total, active, critical, high] = await Promise.all([
      this.prisma.alert.count(),
      this.prisma.alert.count({ where: { status: 'active' } }),
      this.prisma.alert.count({
        where: { severity: 'critical', status: 'active' },
      }),
      this.prisma.alert.count({
        where: { severity: 'high', status: 'active' },
      }),
    ]);

    return { total, active, critical, high };
  }
}
