import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

interface SsoJwtPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
  tenant_id: string;
  tenant_name: string;
  app_id: string;
  iat: number;
  exp: number;
}

@Injectable()
export class SsoAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('No authentication token provided');
    }

    try {
      const payload = await this.jwtService.verifyAsync<SsoJwtPayload>(token, {
        secret: this.configService.get<string>('sso.jwtSecret'),
      });

      request['user'] = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenant_id,
        tenantName: payload.tenant_name,
      };

      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired SSO token');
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
