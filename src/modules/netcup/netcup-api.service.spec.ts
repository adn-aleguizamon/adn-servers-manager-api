import { Test, TestingModule } from '@nestjs/testing';
import { NetcupApiService } from './netcup-api.service';
import { NetcupAuthService } from './netcup-auth.service';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { of, throwError } from 'rxjs';
import { AxiosError } from 'axios';

describe('NetcupApiService', () => {
  let service: NetcupApiService;
  let authService: DeepMockProxy<NetcupAuthService>;
  let httpService: DeepMockProxy<HttpService>;
  let configService: DeepMockProxy<ConfigService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NetcupApiService,
        { provide: NetcupAuthService, useValue: mockDeep<NetcupAuthService>() },
        { provide: HttpService, useValue: mockDeep<HttpService>() },
        { provide: ConfigService, useValue: mockDeep<ConfigService>() },
      ],
    }).compile();

    service = module.get<NetcupApiService>(NetcupApiService);
    authService = module.get(NetcupAuthService);
    httpService = module.get(HttpService);
    configService = module.get(ConfigService);

    configService.get.mockReturnValue('https://api.netcup.com');
    authService.getValidToken.mockResolvedValue('valid-token');
  });

  describe('get() - Request exitoso', () => {
    it('debe realizar request exitoso', async () => {
      const mockResponse = {
        data: { id: 831117, name: 'NUBE11' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as any,
      };
      
      httpService.get.mockReturnValue(of(mockResponse) as any);

      const result = await service.get('/servers/831117');

      expect(result).toEqual({ id: 831117, name: 'NUBE11' });
      expect(httpService.get).toHaveBeenCalled();
    });
  });

  describe('get() - Error 429 con retry', () => {
    it('debe reintentar con backoff en error 429', async () => {
      const error429 = {
        response: { status: 429, data: {} },
        isAxiosError: true,
      } as AxiosError;

      const mockResponse = {
        data: { success: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as any,
      };

      httpService.get
        .mockReturnValueOnce(throwError(() => error429) as any)
        .mockReturnValueOnce(of(mockResponse) as any);

      const result = await service.get('/servers');

      expect(result).toEqual({ success: true });
      expect(httpService.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('get() - Error 500 con retry', () => {
    it('debe reintentar con backoff en error 500', async () => {
      const error500 = {
        response: { status: 500, data: {} },
        isAxiosError: true,
      } as AxiosError;

      const mockResponse = {
        data: { success: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as any,
      };

      httpService.get
        .mockReturnValueOnce(throwError(() => error500) as any)
        .mockReturnValueOnce(of(mockResponse) as any);

      const result = await service.get('/servers');

      expect(result).toEqual({ success: true });
      expect(httpService.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('get() - Error 404 sin retry', () => {
    it('debe lanzar inmediatamente en error 404', async () => {
      const error404 = {
        response: { status: 404, data: {} },
        isAxiosError: true,
      } as AxiosError;

      httpService.get.mockReturnValue(throwError(() => error404));

      await expect(service.get('/servers/999999')).rejects.toThrow();
      expect(httpService.get).toHaveBeenCalledTimes(1);
    });
  });

  describe('get() - 3 reintentos fallidos', () => {
    it('debe lanzar error final después de 3 reintentos', async () => {
      const error500 = {
        response: { status: 500, data: {} },
        isAxiosError: true,
      } as AxiosError;

      httpService.get.mockReturnValue(throwError(() => error500));

      await expect(service.get('/servers')).rejects.toThrow();
      expect(httpService.get).toHaveBeenCalledTimes(3);
    });
  });

  describe('get() - Token en header', () => {
    it('debe agregar token automáticamente al header', async () => {
      const mockResponse = {
        data: { success: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as any,
      };
      
      httpService.get.mockReturnValue(of(mockResponse) as any);

      await service.get('/servers');

      expect(authService.getValidToken).toHaveBeenCalled();
      expect(httpService.get).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer valid-token',
          }),
        }),
      );
    });
  });
});
