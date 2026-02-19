import { Test, TestingModule } from '@nestjs/testing';
import { NetcupAuthService } from './netcup-auth.service';
import { PrismaService } from '../../database/prisma.service';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { UnauthorizedException } from '@nestjs/common';
import { of } from 'rxjs';

describe('NetcupAuthService', () => {
  let service: NetcupAuthService;
  let prisma: DeepMockProxy<PrismaService>;
  let httpService: DeepMockProxy<HttpService>;
  let configService: DeepMockProxy<ConfigService>;

  const mockToken = {
    id: 'token-123',
    accessToken: 'access-token-123',
    refreshToken: 'refresh-token-123',
    tokenType: 'Bearer',
    expiresAt: new Date(Date.now() + 3600000),
    scope: 'read write',
    isActive: true,
    createdBy: 'test@adn.com',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NetcupAuthService,
        { provide: PrismaService, useValue: mockDeep<PrismaService>() },
        { provide: HttpService, useValue: mockDeep<HttpService>() },
        { provide: ConfigService, useValue: mockDeep<ConfigService>() },
      ],
    }).compile();

    service = module.get<NetcupAuthService>(NetcupAuthService);
    prisma = module.get(PrismaService);
    httpService = module.get(HttpService);
    configService = module.get(ConfigService);

    configService.get.mockReturnValue('https://api.netcup.com');
    
    // Mock axiosRef
    (httpService as any).axiosRef = {
      post: jest.fn(),
    };
  });

  describe('getValidToken() - Token válido', () => {
    it('debe retornar token directamente si es válido', async () => {
      prisma.netcupOAuthToken.findFirst.mockResolvedValue(mockToken);

      const result = await service.getValidToken();

      expect(result).toBe(mockToken.accessToken);
      expect(prisma.netcupOAuthToken.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true },
        }),
      );
    });
  });

  describe('getValidToken() - Token por expirar', () => {
    it('debe renovar automáticamente si el token está por expirar', async () => {
      const expiringToken = {
        ...mockToken,
        expiresAt: new Date(Date.now() + 60000),
      };

      prisma.netcupOAuthToken.findFirst.mockResolvedValue(expiringToken);

      (httpService.axiosRef.post as jest.Mock).mockResolvedValue({
        data: {
          access_token: 'new-access-token',
          refresh_token: 'new-refresh-token',
          expires_in: 3600,
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as any,
      });

      prisma.netcupOAuthToken.update.mockResolvedValue({
        ...mockToken,
        accessToken: 'new-access-token',
      });

      const result = await service.getValidToken();

      expect(httpService.axiosRef.post).toHaveBeenCalled();
      expect(prisma.netcupOAuthToken.update).toHaveBeenCalled();
    });
  });

  describe('getValidToken() - No hay token activo', () => {
    it('debe lanzar excepción si no hay token activo', async () => {
      prisma.netcupOAuthToken.findFirst.mockResolvedValue(null);

      await expect(service.getValidToken()).rejects.toThrow(
        'Netcup no está conectado',
      );
    });
  });

  describe('refreshToken() - Renovación exitosa', () => {
    it('debe renovar y actualizar BD', async () => {
      prisma.netcupOAuthToken.findFirst.mockResolvedValue(mockToken);

      (httpService.axiosRef.post as jest.Mock).mockResolvedValue({
        data: {
          access_token: 'new-access-token',
          refresh_token: 'new-refresh-token',
          expires_in: 3600,
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as any,
      });

      prisma.netcupOAuthToken.update.mockResolvedValue({
        ...mockToken,
        accessToken: 'new-access-token',
      });

      await service.refreshToken(mockToken);

      expect(httpService.axiosRef.post).toHaveBeenCalled();
      expect(prisma.netcupOAuthToken.update).toHaveBeenCalled();
    });
  });
});
