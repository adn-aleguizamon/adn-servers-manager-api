import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { AuthenticatedUser } from '../types/authenticated-user.type';

@Injectable()
export class DevAuthGuard implements CanActivate {
  private readonly logger = new Logger(DevAuthGuard.name);

  constructor(private readonly configService: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    // Usuario mock para desarrollo
    const mockUser: AuthenticatedUser = {
      id: this.configService.get<string>('dev.mockUserId') || 'dev-user-123',
      email:
        this.configService.get<string>('dev.mockUserEmail') ||
        'dev@localhost.com',
      name:
        this.configService.get<string>('dev.mockUserName') || 'Developer User',
      role: (this.configService.get<string>('dev.mockUserRole') ||
        'user') as AuthenticatedUser['role'],
      tenantId:
        this.configService.get<string>('dev.mockTenantId') || 'dev-tenant-123',
      tenantName:
        this.configService.get<string>('dev.mockTenantName') ||
        'Development Tenant',
    };

    request['user'] = mockUser;

    this.logger.debug(
      `🔓 Dev mode: Usuario mock inyectado - ${mockUser.email}`,
    );

    return true;
  }
}
