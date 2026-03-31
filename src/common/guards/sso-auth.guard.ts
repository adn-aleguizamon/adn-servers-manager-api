import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AuthenticatedUser } from '../types/authenticated-user.type';
import { DevAuthGuard } from './dev-auth.guard';

interface SsoJwtPayload {
  sub: string;
  email: string;
  name: string;
  role: AuthenticatedUser['role'];
  tenant_id: string;
  tenant_name: string;
  app_id: string;
  iat: number;
  exp: number;
}

@Injectable()
export class SsoAuthGuard implements CanActivate {
  private readonly logger = new Logger(SsoAuthGuard.name);
  private readonly devAuthGuard: DevAuthGuard;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.devAuthGuard = new DevAuthGuard(configService);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const enableDevMode =
      this.configService.get<string>('dev.enableDevMode') === 'true';

    if (enableDevMode) {
      this.logger.warn('🔓 DEV MODE ENABLED - Using mock authentication');
      return this.devAuthGuard.canActivate(context);
    }

    const request = context.switchToHttp().getRequest<Request>();

    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Token no proporcionado');
    }

    try {
      const payload = await this.jwtService.verifyAsync<SsoJwtPayload>(token, {
        secret: this.configService.get<string>('sso.jwtSecret'),
      });

      const user: AuthenticatedUser = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenant_id,
        tenantName: payload.tenant_name,
      };

      request['user'] = user;

      return true;
    } catch {
      throw new UnauthorizedException('Token inválido o expirado');
    }
  }

  private extractToken(request: Request): string | null {
    const cookies = request.cookies as Record<string, string> | undefined;
    const cookieToken = cookies?.access_token;
    if (cookieToken) return cookieToken;

    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    return null;
  }
}
