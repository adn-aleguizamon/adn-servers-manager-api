import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { AxiosError } from 'axios';
import * as crypto from 'crypto';

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly ssoApiUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.ssoApiUrl = this.configService
      .get<string>('sso.apiUrl')
      .replace(/\/+$/, '');
    this.clientId = this.configService.get<string>('sso.clientId');
    this.clientSecret = this.configService.get<string>('sso.clientSecret');
    this.redirectUri = this.configService.get<string>('sso.redirectUri');
  }

  generatePkce(): { codeVerifier: string; codeChallenge: string } {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    return { codeVerifier, codeChallenge };
  }

  generateState(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  async exchangeCode(
    code: string,
    codeVerifier: string,
  ): Promise<TokenResponse> {
    try {
      const response = await this.httpService.axiosRef.post<TokenResponse>(
        `${this.ssoApiUrl}/oauth/token`,
        {
          grant_type: 'authorization_code',
          code,
          client_id: this.clientId,
          client_secret: this.clientSecret,
          redirect_uri: this.redirectUri,
          code_verifier: codeVerifier,
        },
      );
      return response.data;
    } catch (err) {
      const error = err as AxiosError<{ message?: string }>;
      this.logger.error(
        `Error exchanging code for tokens: ${error.response?.data?.message || error.message}`,
      );
      throw new UnauthorizedException('Failed to exchange authorization code');
    }
  }

  async refreshTokens(refreshToken: string): Promise<TokenResponse> {
    try {
      const response = await this.httpService.axiosRef.post<TokenResponse>(
        `${this.ssoApiUrl}/oauth/token`,
        {
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: this.clientId,
          client_secret: this.clientSecret,
        },
      );
      return response.data;
    } catch (err) {
      const error = err as AxiosError<{ message?: string }>;
      this.logger.error(
        `Error refreshing tokens: ${error.response?.data?.message || error.message}`,
      );
      throw new UnauthorizedException('Failed to refresh tokens');
    }
  }

  async revokeToken(refreshToken: string): Promise<void> {
    try {
      await this.httpService.axiosRef.post(`${this.ssoApiUrl}/oauth/revoke`, {
        token: refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      });
    } catch (err) {
      const error = err as AxiosError<{ message?: string }>;
      this.logger.error(
        `Error revoking token: ${error.response?.data?.message || error.message}`,
      );
    }
  }
}
