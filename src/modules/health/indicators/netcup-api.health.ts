import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult } from '@nestjs/terminus';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class NetcupApiHealthIndicator extends HealthIndicator {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const token = await this.prisma.netcupOAuthToken.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      });

      if (!token) {
        return this.getStatus(key, true, { authenticated: false });
      }

      const isExpired = token.expiresAt.getTime() < Date.now();

      return this.getStatus(key, true, {
        authenticated: !isExpired,
        expiresAt: token.expiresAt.toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      return this.getStatus(key, false, { message });
    }
  }
}
