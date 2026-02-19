import { Test, TestingModule } from '@nestjs/testing';
import { SnapshotConfigService } from './snapshot-config.service';
import { PrismaService } from '../../database/prisma.service';
import { NetcupServersService } from '../netcup/netcup-servers.service';
import { SnapshotSchedulerService } from '../snapshot-execution/snapshot-scheduler.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { ConflictException, NotFoundException } from '@nestjs/common';

describe('SnapshotConfigService', () => {
  let service: SnapshotConfigService;
  let prisma: DeepMockProxy<PrismaService>;
  let netcupServers: DeepMockProxy<NetcupServersService>;
  let scheduler: DeepMockProxy<SnapshotSchedulerService>;
  let auditLog: DeepMockProxy<AuditLogService>;

  const mockConfig = {
    id: 'config-123',
    netcupServerId: 831117,
    netcupServerName: 'NUBE11',
    schedule: '0 2 * * *',
    timezone: 'America/Caracas',
    diskName: 'vda',
    onlineSnapshot: false,
    shutdownBefore: true,
    startupAfter: true,
    retentionDays: 30,
    maxSnapshots: 10,
    enabled: true,
    description: 'Test config',
    createdBy: 'test@adn.com',
    updatedBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockUser = 'test@adn.com';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SnapshotConfigService,
        { provide: PrismaService, useValue: mockDeep<PrismaService>() },
        {
          provide: NetcupServersService,
          useValue: mockDeep<NetcupServersService>(),
        },
        {
          provide: SnapshotSchedulerService,
          useValue: mockDeep<SnapshotSchedulerService>(),
        },
        { provide: AuditLogService, useValue: mockDeep<AuditLogService>() },
      ],
    }).compile();

    service = module.get<SnapshotConfigService>(SnapshotConfigService);
    prisma = module.get(PrismaService);
    netcupServers = module.get(NetcupServersService);
    scheduler = module.get(SnapshotSchedulerService);
    auditLog = module.get(AuditLogService);
  });

  describe('create() - Exitoso', () => {
    it('debe crear config exitosamente', async () => {
      netcupServers.getServer.mockResolvedValue({
        id: 831117,
        name: 'v2202601320445429944',
        nickname: 'NUBE11',
        hostname: 'v2202601320445429944.hotsrv.de',
      } as any);

      prisma.snapshotConfig.findUnique.mockResolvedValue(null);
      prisma.snapshotConfig.create.mockResolvedValue(mockConfig);

      const result = await service.create(
        {
          netcupServerId: 831117,
          schedule: '0 2 * * *',
          timezone: 'America/Caracas',
          diskName: 'vda',
          onlineSnapshot: false,
          shutdownBefore: true,
          startupAfter: true,
          retentionDays: 30,
          maxSnapshots: 10,
          description: 'Test',
        },
        mockUser,
      );

      expect(netcupServers.getServer).toHaveBeenCalledWith(831117);
      expect(prisma.snapshotConfig.create).toHaveBeenCalled();
      expect(scheduler.scheduleConfig).toHaveBeenCalled();
      expect(result).toEqual(mockConfig);
    });
  });

  describe('create() - Servidor no existe', () => {
    it('debe lanzar error si el servidor no existe en Netcup', async () => {
      netcupServers.getServer.mockRejectedValue(
        new NotFoundException('Server not found'),
      );

      await expect(
        service.create(
          {
            netcupServerId: 999999,
            schedule: '0 2 * * *',
            timezone: 'America/Caracas',
            diskName: 'vda',
            onlineSnapshot: false,
            shutdownBefore: true,
            startupAfter: true,
            retentionDays: 30,
            maxSnapshots: 10,
          },
          mockUser,
        ),
      ).rejects.toThrow();
    });
  });

  describe('create() - Config duplicada', () => {
    it('debe lanzar 409 si ya existe config para el mismo servidor', async () => {
      netcupServers.getServer.mockResolvedValue({
        id: 831117,
        name: 'v2202601320445429944',
        nickname: 'NUBE11',
        hostname: 'v2202601320445429944.hotsrv.de',
      } as any);

      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);

      await expect(
        service.create(
          {
            netcupServerId: 831117,
            schedule: '0 2 * * *',
            timezone: 'America/Caracas',
            diskName: 'vda',
            onlineSnapshot: false,
            shutdownBefore: true,
            startupAfter: true,
            retentionDays: 30,
            maxSnapshots: 10,
          },
          mockUser,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('create() - Cron expression inválida', () => {
    it('debe lanzar error si la expresión cron es inválida', async () => {
      netcupServers.getServer.mockResolvedValue({
        id: 831117,
        name: 'v2202601320445429944',
        nickname: 'NUBE11',
        hostname: 'v2202601320445429944.hotsrv.de',
      } as any);

      await expect(
        service.create(
          {
            netcupServerId: 831117,
            schedule: 'invalid cron',
            timezone: 'America/Caracas',
            diskName: 'vda',
            onlineSnapshot: false,
            shutdownBefore: true,
            startupAfter: true,
            retentionDays: 30,
            maxSnapshots: 10,
          },
          mockUser,
        ),
      ).rejects.toThrow();
    });
  });

  describe('create() - onlineSnapshot desactiva shutdown/startup', () => {
    it('debe desactivar shutdown/startup si onlineSnapshot=true', async () => {
      netcupServers.getServer.mockResolvedValue({
        id: 831117,
        name: 'v2202601320445429944',
        nickname: 'NUBE11',
        hostname: 'v2202601320445429944.hotsrv.de',
      } as any);

      prisma.snapshotConfig.findUnique.mockResolvedValue(null);
      prisma.snapshotConfig.create.mockResolvedValue({
        ...mockConfig,
        onlineSnapshot: true,
        shutdownBefore: false,
        startupAfter: false,
      });

      const result = await service.create(
        {
          netcupServerId: 831117,
          schedule: '0 2 * * *',
          timezone: 'America/Caracas',
          diskName: 'vda',
          onlineSnapshot: true,
          shutdownBefore: true,
          startupAfter: true,
          retentionDays: 30,
          maxSnapshots: 10,
        },
        mockUser,
      );

      expect(result.shutdownBefore).toBe(false);
      expect(result.startupAfter).toBe(false);
    });
  });

  describe('update() - Actualiza campos', () => {
    it('debe actualizar campos correctamente', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotConfig.update.mockResolvedValue({
        ...mockConfig,
        retentionDays: 15,
      });

      const result = await service.update(
        mockConfig.id,
        {
          retentionDays: 15,
        },
        mockUser,
      );

      expect(prisma.snapshotConfig.update).toHaveBeenCalled();
      expect(scheduler.reloadConfig).toHaveBeenCalledWith(mockConfig.id);
      expect(result.retentionDays).toBe(15);
    });
  });

  describe('remove() - Elimina config', () => {
    it('debe eliminar config y desprogramar', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotConfig.delete.mockResolvedValue(mockConfig);

      await service.remove(mockConfig.id, mockUser);

      expect(scheduler.unscheduleConfig).toHaveBeenCalledWith(mockConfig.id);
      expect(prisma.snapshotConfig.delete).toHaveBeenCalled();
    });
  });

  describe('toggle() - Invierte enabled', () => {
    it('debe invertir enabled y recargar scheduler', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotConfig.update.mockResolvedValue({
        ...mockConfig,
        enabled: false,
      });

      const result = await service.toggle(mockConfig.id, mockUser);

      expect(result.enabled).toBe(false);
      expect(scheduler.reloadConfig).toHaveBeenCalledWith(mockConfig.id);
    });
  });

  describe('findAll() - Paginación y filtros', () => {
    it('debe aplicar paginación y filtros correctamente', async () => {
      prisma.snapshotConfig.findMany.mockResolvedValue([
        {
          ...mockConfig,
          executions: [],
        },
      ] as any);
      prisma.snapshotConfig.count.mockResolvedValue(1);

      const result = await service.findAll({
        page: 1,
        limit: 20,
        enabled: true,
      });

      expect(prisma.snapshotConfig.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ enabled: true }),
          skip: 0,
          take: 20,
        }),
      );
      expect(result.data).toHaveLength(1);
    });
  });
});
