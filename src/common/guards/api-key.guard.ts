import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'];

    if (!apiKey) {
      throw new UnauthorizedException('API Key is required');
    }

    const server = await this.prisma.databaseServer.findFirst({
      where: {
        apiKey,
        deletedAt: null,
        status: 'active',
      },
    });

    if (!server) {
      throw new UnauthorizedException('Invalid API Key');
    }

    request.server = server;

    return true;
  }
}
