import {
  Injectable,
  Logger,
  NotFoundException,
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { NetcupAuthService } from './netcup-auth.service';
import { AxiosResponse } from 'axios';

@Injectable()
export class NetcupApiService {
  private readonly logger = new Logger(NetcupApiService.name);
  private readonly baseUrl: string;
  private lastRequestTime = 0;
  private readonly minRequestInterval = 1000;

  constructor(
    private readonly httpService: HttpService,
    private readonly netcupAuthService: NetcupAuthService,
    private readonly configService: ConfigService,
  ) {
    this.baseUrl = this.configService.get<string>('netcup.apiBaseUrl');
  }

  async get<T>(path: string, params?: Record<string, any>): Promise<T> {
    await this.enforceRateLimit();
    const token = await this.netcupAuthService.getValidToken();

    this.logger.debug(`GET ${this.baseUrl}${path}`);

    const response = await this.withRetry<AxiosResponse<T>>(() =>
      this.httpService.axiosRef.get<T>(`${this.baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        params,
      }),
    );

    this.logger.debug(`GET ${this.baseUrl}${path} - Success`);
    return response.data;
  }

  async post<T>(path: string, data?: any): Promise<T> {
    await this.enforceRateLimit();
    const token = await this.netcupAuthService.getValidToken();

    this.logger.debug(`POST ${this.baseUrl}${path}`);

    const response = await this.withRetry<AxiosResponse<T>>(() =>
      this.httpService.axiosRef.post<T>(`${this.baseUrl}${path}`, data, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );

    this.logger.debug(`POST ${this.baseUrl}${path} - Success`);
    return response.data;
  }

  async patch<T>(path: string, data?: any): Promise<T> {
    await this.enforceRateLimit();
    const token = await this.netcupAuthService.getValidToken();

    this.logger.debug(`PATCH ${this.baseUrl}${path}`);

    const response = await this.withRetry<AxiosResponse<T>>(() =>
      this.httpService.axiosRef.patch<T>(`${this.baseUrl}${path}`, data, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/merge-patch+json',
        },
      }),
    );

    this.logger.debug(`PATCH ${this.baseUrl}${path} - Success`);
    return response.data;
  }

  async delete<T>(path: string): Promise<T> {
    await this.enforceRateLimit();
    const token = await this.netcupAuthService.getValidToken();

    this.logger.debug(`DELETE ${this.baseUrl}${path}`);

    const response = await this.withRetry<AxiosResponse<T>>(() =>
      this.httpService.axiosRef.delete<T>(`${this.baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );

    this.logger.debug(`DELETE ${this.baseUrl}${path} - Success`);
    return response.data;
  }

  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;

    if (timeSinceLastRequest < this.minRequestInterval) {
      const delay = this.minRequestInterval - timeSinceLastRequest;
      this.logger.debug(`Rate limiting: waiting ${delay}ms`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    this.lastRequestTime = Date.now();
  }

  private async withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        if (attempt === maxRetries) {
          this.handleNetcupError(error);
          throw error;
        }

        const isRetryable = this.isRetryableError(error);
        if (!isRetryable) {
          this.handleNetcupError(error);
          throw error;
        }

        const delay = Math.pow(2, attempt - 1) * 1000;
        this.logger.warn(
          `Netcup API error (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private isRetryableError(error: unknown): boolean {
    const axiosError = error as { response?: { status: number } };
    const status = axiosError?.response?.status;
    return status === 429 || status === 500 || status === 502 || status === 503;
  }

  private handleNetcupError(error: unknown): void {
    const axiosError = error as {
      response?: { status: number; data?: { message?: string } };
      message?: string;
    };

    if (!axiosError?.response) {
      this.logger.error('Netcup API error without response', error);
      return;
    }

    const status = axiosError.response.status;
    const message =
      axiosError.response.data?.message ||
      axiosError.message ||
      'Unknown error';

    this.logger.error(`Netcup API error ${status}: ${message}`);

    if (status === 401 || status === 403) {
      throw new ServiceUnavailableException(
        'Token de Netcup inválido o expirado',
      );
    }

    if (status === 404) {
      throw new NotFoundException('Recurso no encontrado en Netcup');
    }

    if (status === 429) {
      throw new ServiceUnavailableException(
        'Rate limit de Netcup excedido, intente más tarde',
      );
    }

    if (status >= 500) {
      throw new BadGatewayException(
        'Error en el servidor de Netcup, intente más tarde',
      );
    }
  }
}
