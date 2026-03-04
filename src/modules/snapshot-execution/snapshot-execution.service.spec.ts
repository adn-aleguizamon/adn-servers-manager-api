import { Test, TestingModule } from '@nestjs/testing';
import { SnapshotExecutionService } from './snapshot-execution.service';
import { PrismaService } from '../../database/prisma.service';
import { NetcupServersService } from '../netcup/netcup-servers.service';
import { NetcupSnapshotsService } from '../netcup/netcup-snapshots.service';
import { NetcupTasksService } from '../netcup/netcup-tasks.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SnapshotMonitorService } from './snapshot-monitor.service';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';

describe('SnapshotExecutionService', () => {
  let service: SnapshotExecutionService;
  let prisma: DeepMockProxy<PrismaService>;
  let netcupServers: DeepMockProxy<NetcupServersService>;
  let netcupSnapshots: DeepMockProxy<NetcupSnapshotsService>;
  let netcupTasks: DeepMockProxy<NetcupTasksService>;
  let auditLog: DeepMockProxy<AuditLogService>;
  let monitor: DeepMockProxy<SnapshotMonitorService>;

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SnapshotExecutionService,
        { provide: PrismaService, useValue: mockDeep<PrismaService>() },
        {
          provide: NetcupServersService,
          useValue: mockDeep<NetcupServersService>(),
        },
        {
          provide: NetcupSnapshotsService,
          useValue: mockDeep<NetcupSnapshotsService>(),
        },
        {
          provide: NetcupTasksService,
          useValue: mockDeep<NetcupTasksService>(),
        },
        { provide: AuditLogService, useValue: mockDeep<AuditLogService>() },
        {
          provide: SnapshotMonitorService,
          useValue: mockDeep<SnapshotMonitorService>(),
        },
      ],
    }).compile();

    service = module.get<SnapshotExecutionService>(SnapshotExecutionService);
    prisma = module.get(PrismaService);
    netcupServers = module.get(NetcupServersService);
    netcupSnapshots = module.get(NetcupSnapshotsService);
    netcupTasks = module.get(NetcupTasksService);
    auditLog = module.get(AuditLogService);
    monitor = module.get(SnapshotMonitorService);
  });

  describe('execute() - Flujo completo exitoso', () => {
    it('debe ejecutar el flujo completo de snapshot exitosamente', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotExecution.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ pg_try_advisory_lock: true }]);
      prisma.snapshotExecution.create.mockResolvedValue({
        id: 'exec-123',
        configId: mockConfig.id,
        netcupServerId: mockConfig.netcupServerId,
        snapshotName: 'auto-831117-2026-02-18',
        status: 'PENDING',
        progress: 0,
        triggeredBy: 'scheduler',
        netcupTaskUuid: null,
        errorMessage: null,
        snapshotSize: null,
        serverWasShutdown: false,
        serverWasStarted: false,
        snapshotsCleaned: 0,
        startedAt: new Date(),
        completedAt: null,
      });

      netcupSnapshots.dryRun.mockResolvedValue({ errors: [] });
      netcupServers.getServerState.mockResolvedValue('RUNNING');
      netcupSnapshots.createSnapshot.mockResolvedValue({
        id: 1,
        uuid: 'task-123',
        serverId: 831117,
        name: 'Server snapshot creation',
        state: 'pending',
        progress: 0,
        startedAt: new Date().toISOString(),
      });
      netcupSnapshots.listSnapshots.mockResolvedValue([]);
      netcupSnapshots.getSnapshot.mockResolvedValue({
        name: 'auto-831117-2026-02-18',
        state: 'available',
        size: 10737418240,
        createdAt: new Date().toISOString(),
      });

      await service.execute(mockConfig.id);

      expect(prisma.snapshotConfig.findUnique).toHaveBeenCalledWith({
        where: { id: mockConfig.id },
      });
      expect(netcupSnapshots.dryRun).toHaveBeenCalled();
      expect(netcupServers.stopServer).toHaveBeenCalled();
      expect(netcupSnapshots.createSnapshot).toHaveBeenCalled();
      expect(auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'execution.completed',
        }),
      );
    });
  });

  describe('execute() - Config no encontrada', () => {
    it('debe salir sin ejecutar si la config no existe', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(null);

      await service.execute('nonexistent-id');

      expect(prisma.snapshotExecution.create).not.toHaveBeenCalled();
      expect(netcupSnapshots.dryRun).not.toHaveBeenCalled();
    });
  });

  describe('execute() - Config deshabilitada', () => {
    it('debe salir sin ejecutar si la config está deshabilitada', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue({
        ...mockConfig,
        enabled: false,
      });

      await service.execute(mockConfig.id);

      expect(prisma.snapshotExecution.create).not.toHaveBeenCalled();
      expect(netcupSnapshots.dryRun).not.toHaveBeenCalled();
    });
  });

  describe('execute() - Lock activo', () => {
    it('debe saltar ejecución si hay un lock activo', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotExecution.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ pg_try_advisory_lock: false }]);

      await service.execute(mockConfig.id);

      expect(prisma.snapshotExecution.create).not.toHaveBeenCalled();
    });
  });

  describe('execute() - Dry-run falla', () => {
    it('debe marcar como FAILED si el dry-run falla', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotExecution.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ pg_try_advisory_lock: true }]);
      prisma.snapshotExecution.create.mockResolvedValue({
        id: 'exec-123',
        configId: mockConfig.id,
        netcupServerId: mockConfig.netcupServerId,
        snapshotName: 'auto-831117-2026-02-18',
        status: 'PENDING',
        progress: 0,
        triggeredBy: 'scheduler',
        netcupTaskUuid: null,
        errorMessage: null,
        snapshotSize: null,
        serverWasShutdown: false,
        serverWasStarted: false,
        snapshotsCleaned: 0,
        startedAt: new Date(),
        completedAt: null,
      });

      netcupSnapshots.dryRun.mockResolvedValue({
        errors: ['Disk not found'],
      });

      await service.execute(mockConfig.id);

      expect(prisma.snapshotExecution.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
            errorMessage: expect.stringContaining('Dry-run falló'),
          }),
        }),
      );
    });
  });

  describe('execute() - Error al apagar servidor', () => {
    it('debe intentar recuperación si falla al apagar servidor', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);
      prisma.snapshotExecution.findFirst.mockResolvedValue(null);
      prisma.$queryRaw.mockResolvedValue([{ pg_try_advisory_lock: true }]);
      prisma.snapshotExecution.create.mockResolvedValue({
        id: 'exec-123',
        configId: mockConfig.id,
        netcupServerId: mockConfig.netcupServerId,
        snapshotName: 'auto-831117-2026-02-18',
        status: 'PENDING',
        progress: 0,
        triggeredBy: 'scheduler',
        netcupTaskUuid: null,
        errorMessage: null,
        snapshotSize: null,
        serverWasShutdown: false,
        serverWasStarted: false,
        snapshotsCleaned: 0,
        startedAt: new Date(),
        completedAt: null,
      });

      netcupSnapshots.dryRun.mockResolvedValue({ errors: [] });
      netcupServers.getServerState.mockResolvedValue('RUNNING');
      netcupServers.stopServer.mockRejectedValue(new Error('Stop failed'));

      await service.execute(mockConfig.id);

      expect(prisma.snapshotExecution.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'FAILED',
          }),
        }),
      );
    });
  });

  describe('cleanupOldSnapshots() - Elimina por retención', () => {
    it('debe eliminar snapshots que exceden el período de retención', async () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 40);

      netcupSnapshots.listSnapshots.mockResolvedValue([
        {
          name: 'auto-831117-2026-01-01',
          state: 'available',
          createdAt: oldDate.toISOString(),
          size: 1000,
        },
        {
          name: 'auto-831117-2026-02-18',
          state: 'available',
          createdAt: new Date().toISOString(),
          size: 1000,
        },
      ]);

      const result = await service['cleanupOldSnapshots'](
        831117,
        30,
        10,
        'exec-123',
      );

      expect(netcupSnapshots.deleteSnapshot).toHaveBeenCalledWith(
        831117,
        'auto-831117-2026-01-01',
      );
      expect(result).toBeGreaterThan(0);
    });
  });

  describe('cleanupOldSnapshots() - Elimina por máximo', () => {
    it('debe eliminar snapshots que exceden el máximo permitido', async () => {
      const snapshots = Array.from({ length: 12 }, (_, i) => ({
        name: `auto-831117-2026-02-${String(i + 1).padStart(2, '0')}`,
        state: 'available',
        createdAt: new Date(2026, 1, i + 1).toISOString(),
        size: 1000,
      }));

      netcupSnapshots.listSnapshots.mockResolvedValue(snapshots);

      const result = await service['cleanupOldSnapshots'](
        831117,
        365,
        10,
        'exec-123',
      );

      expect(netcupSnapshots.deleteSnapshot).toHaveBeenCalledTimes(2);
      expect(result).toBe(2);
    });
  });

  describe('cleanupOldSnapshots() - No elimina snapshots manuales', () => {
    it('no debe eliminar snapshots sin prefijo auto-', async () => {
      netcupSnapshots.listSnapshots.mockResolvedValue([
        {
          name: 'manual-snapshot-1',
          state: 'available',
          createdAt: new Date(2020, 1, 1).toISOString(),
          size: 1000,
        },
        {
          name: 'backup-important',
          state: 'available',
          createdAt: new Date(2020, 1, 1).toISOString(),
          size: 1000,
        },
      ]);

      const result = await service['cleanupOldSnapshots'](
        831117,
        30,
        10,
        'exec-123',
      );

      expect(netcupSnapshots.deleteSnapshot).not.toHaveBeenCalled();
      expect(result).toBe(0);
    });
  });

  describe('cleanupOldSnapshots() - Tolerante a fallos', () => {
    it('debe continuar eliminando aunque falle uno', async () => {
      netcupSnapshots.listSnapshots.mockResolvedValue([
        {
          name: 'auto-831117-2026-01-01',
          state: 'available',
          createdAt: new Date(2020, 1, 1).toISOString(),
          size: 1000,
        },
        {
          name: 'auto-831117-2026-01-02',
          state: 'available',
          createdAt: new Date(2020, 1, 2).toISOString(),
          size: 1000,
        },
      ]);

      netcupSnapshots.deleteSnapshot
        .mockRejectedValueOnce(new Error('Delete failed'))
        .mockResolvedValueOnce(undefined);

      const result = await service['cleanupOldSnapshots'](
        831117,
        30,
        1,
        'exec-123',
      );

      expect(netcupSnapshots.deleteSnapshot).toHaveBeenCalledTimes(2);
      expect(result).toBe(1);
    });
  });

  describe('generateSnapshotName()', () => {
    it('debe generar nombre con formato correcto auto{serverId}{YYYYMMDDHHmmss} (solo letras y dígitos)', () => {
      const name = service['generateSnapshotName'](831117);

      expect(name).toMatch(/^auto831117\d{14}$/);
      expect(name).toContain('auto831117');
      expect(name.length).toBeLessThanOrEqual(25);
    });
  });
});
