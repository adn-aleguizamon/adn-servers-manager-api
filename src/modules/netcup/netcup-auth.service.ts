import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class NetcupAuthService {
  private readonly logger = new Logger(NetcupAuthService.name);
  private readonly oauthTokenUrl: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.oauthTokenUrl = this.configService.get<string>('netcup.oauthTokenUrl');
  }

  async getValidToken(): Promise<string> {
    const token = await this.prisma.netcupOAuthToken.findFirst({
      where: { isActive: true },
    });

    if (!token) {
      throw new ServiceUnavailableException(
        'Netcup no está conectado. Por favor, complete el flujo de autenticación OAuth.',
      );
    }

    const fiveMinutes = 5 * 60 * 1000;
    if (token.expiresAt.getTime() - Date.now() < fiveMinutes) {
      this.logger.log('Token de Netcup próximo a expirar, renovando...');
      return this.refreshToken(token);
    }

    return token.accessToken;
  }

  private async refreshToken(token: {
    id: string;
    refreshToken: string;
  }): Promise<string> {
    try {
      const response = await this.httpService.axiosRef.post<{
        access_token: string;
        refresh_token: string;
        expires_in: number;
      }>(this.oauthTokenUrl, {
        grant_type: 'refresh_token',
        refresh_token: token.refreshToken,
      });

      await this.prisma.netcupOAuthToken.update({
        where: { id: token.id },
        data: {
          accessToken: response.data.access_token,
          refreshToken: response.data.refresh_token,
          expiresAt: new Date(Date.now() + response.data.expires_in * 1000),
        },
      });

      this.logger.log('Token de Netcup renovado exitosamente');
      return response.data.access_token;
    } catch (error) {
      this.logger.error('Error al renovar token de Netcup', error);
      throw new ServiceUnavailableException(
        'No se pudo renovar el token de Netcup',
      );
    }
  }
}
