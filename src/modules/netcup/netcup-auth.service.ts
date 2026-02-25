import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { PrismaService } from '../../database/prisma.service';
import { NetcupOAuthToken } from '@prisma/client';
import { DeviceFlowStartResponseDto, AuthStatusResponseDto } from './dto';

interface DeviceFlowResponse {
  device_code: string;
  user_code: string;
  verification_uri: string;
  expires_in: number;
  interval: number;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
}

interface TokenErrorResponse {
  error: string;
  error_description?: string;
}

@Injectable()
export class NetcupAuthService {
  private readonly logger = new Logger(NetcupAuthService.name);
  private readonly oauthTokenUrl: string;
  private readonly oauthDeviceUrl: string;
  private readonly oauthClientId: string;
  private readonly oauthClientSecret: string;

  constructor(
    private readonly httpService: HttpService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.oauthTokenUrl = this.configService.get<string>('netcup.oauthTokenUrl');
    this.oauthDeviceUrl = this.configService.get<string>(
      'netcup.oauthDeviceUrl',
    );
    this.oauthClientId = this.configService.get<string>(
      'netcup.oauthClientId',
    );
    this.oauthClientSecret = this.configService.get<string>(
      'netcup.oauthClientSecret',
    );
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

  async startDeviceFlow(): Promise<DeviceFlowStartResponseDto> {
    try {
      this.logger.log('Iniciando Device Flow con Netcup');

      if (!this.oauthClientId) {
        throw new ServiceUnavailableException(
          'NETCUP_OAUTH_CLIENT_ID no está configurado',
        );
      }

      const params = new URLSearchParams();
      params.append('client_id', this.oauthClientId);

      const response = await this.httpService.axiosRef.post<DeviceFlowResponse>(
        this.oauthDeviceUrl,
        params.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );

      this.logger.log(
        `Device Flow iniciado. User code: ${response.data.user_code}`,
      );

      return {
        userCode: response.data.user_code,
        verificationUri: response.data.verification_uri,
        expiresIn: response.data.expires_in,
        deviceCode: response.data.device_code,
        interval: response.data.interval,
      };
    } catch (error) {
      this.logger.error('Error al iniciar Device Flow', error);
      throw new ServiceUnavailableException(
        'No se pudo iniciar el flujo de autenticación con Netcup',
      );
    }
  }

  async completeDeviceFlow(
    deviceCode: string,
    createdBy: string,
  ): Promise<void> {
    try {
      this.logger.log('Iniciando polling para completar Device Flow');

      if (!this.oauthClientId) {
        throw new ServiceUnavailableException(
          'NETCUP_OAUTH_CLIENT_ID no está configurado',
        );
      }

      const pollInterval = 5000;
      const maxAttempts = 120;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const params = new URLSearchParams();
          params.append('grant_type', 'urn:ietf:params:oauth:grant-type:device_code');
          params.append('device_code', deviceCode);
          params.append('client_id', this.oauthClientId);

          if (this.oauthClientSecret) {
            params.append('client_secret', this.oauthClientSecret);
          }

          const response = await this.httpService.axiosRef.post<
            TokenResponse | TokenErrorResponse
          >(this.oauthTokenUrl, params.toString(), {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          });

          if ('access_token' in response.data) {
            await this.saveTokens(response.data, createdBy);
            this.logger.log('Device Flow completado exitosamente');
            return;
          }
        } catch (error) {
          const axiosError = error as {
            response?: { data?: TokenErrorResponse };
          };
          const errorData = axiosError?.response?.data;

          if (errorData?.error === 'authorization_pending') {
            this.logger.debug(
              `Intento ${attempt}/${maxAttempts}: Usuario aún no ha autorizado`,
            );
            await new Promise((resolve) => setTimeout(resolve, pollInterval));
            continue;
          }

          if (errorData?.error === 'slow_down') {
            this.logger.warn('Rate limit alcanzado, aumentando intervalo');
            await new Promise((resolve) =>
              setTimeout(resolve, pollInterval + 5000),
            );
            continue;
          }

          if (errorData?.error === 'expired_token') {
            throw new BadRequestException(
              'El código de dispositivo ha expirado. Por favor, inicie el flujo nuevamente.',
            );
          }

          if (errorData?.error === 'access_denied') {
            throw new BadRequestException(
              'El usuario rechazó la autorización.',
            );
          }

          throw error;
        }
      }

      throw new BadRequestException(
        'Timeout esperando autorización del usuario. Por favor, intente nuevamente.',
      );
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      this.logger.error('Error al completar Device Flow', error);
      throw new ServiceUnavailableException(
        'Error al completar el flujo de autenticación con Netcup',
      );
    }
  }

  async refreshToken(token: NetcupOAuthToken): Promise<string> {
    try {
      this.logger.log('Renovando token de Netcup');

      if (!this.oauthClientId) {
        throw new ServiceUnavailableException(
          'NETCUP_OAUTH_CLIENT_ID no está configurado',
        );
      }

      const params = new URLSearchParams();
      params.append('grant_type', 'refresh_token');
      params.append('refresh_token', token.refreshToken);
      params.append('client_id', this.oauthClientId);

      if (this.oauthClientSecret) {
        params.append('client_secret', this.oauthClientSecret);
      }

      const response = await this.httpService.axiosRef.post<TokenResponse>(
        this.oauthTokenUrl,
        params.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );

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

      await this.prisma.netcupOAuthToken.update({
        where: { id: token.id },
        data: { isActive: false },
      });

      throw new ServiceUnavailableException(
        'No se pudo renovar el token de Netcup. Por favor, vuelva a autenticarse.',
      );
    }
  }

  async revokeToken(): Promise<void> {
    try {
      const token = await this.prisma.netcupOAuthToken.findFirst({
        where: { isActive: true },
      });

      if (!token) {
        this.logger.warn('No hay token activo para revocar');
        return;
      }

      await this.prisma.netcupOAuthToken.update({
        where: { id: token.id },
        data: { isActive: false },
      });

      this.logger.log('Token de Netcup revocado exitosamente');
    } catch (error) {
      this.logger.error('Error al revocar token de Netcup', error);
      throw new ServiceUnavailableException(
        'No se pudo revocar la conexión con Netcup',
      );
    }
  }

  async getAuthStatus(): Promise<AuthStatusResponseDto> {
    const token = await this.prisma.netcupOAuthToken.findFirst({
      where: { isActive: true },
    });

    if (!token) {
      return { authenticated: false };
    }

    return {
      authenticated: true,
      expiresAt: token.expiresAt,
    };
  }

  private async saveTokens(
    tokenData: TokenResponse,
    createdBy: string,
  ): Promise<void> {
    await this.prisma.netcupOAuthToken.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    await this.prisma.netcupOAuthToken.create({
      data: {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        tokenType: tokenData.token_type,
        expiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
        scope: tokenData.scope,
        isActive: true,
        createdBy,
      },
    });

    this.logger.log('Tokens de Netcup guardados en base de datos');
  }
}
