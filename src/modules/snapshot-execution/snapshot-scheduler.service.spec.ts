import { Test, TestingModule } from '@nestjs/testing';
import { SnapshotSchedulerService } from './snapshot-scheduler.service';
import { PrismaService } from '../../database/prisma.service';
import { SnapshotExecutionService } from './snapshot-execution.service';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';

describe('SnapshotSchedulerService', () => {
  let service: SnapshotSchedulerService;
  let prisma: DeepMockProxy<PrismaService>;
  let executionService: DeepMockProxy<SnapshotExecutionService>;
  let configService: DeepMockProxy<ConfigService>;
  let schedulerRegistry: DeepMockProxy<SchedulerRegistry>;

  const mockConfig = {
    id: 'config-123',
    netcupServerId: 831117,
    netcupServerName: 'NUBE11',
    schedule: '0 2 * * *',
    timezone: 'America/Caracas',
    enabled: true,
    diskName: 'vda',
    onlineSnapshot: false,
    shutdownBefore: true,
    startupAfter: true,
    retentionDays: 30,
    maxSnapshots: 10,
    description: 'Test',
    createdBy: 'test@adn.com',
    updatedBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SnapshotSchedulerService,
        { provide: PrismaService, useValue: mockDeep<PrismaService>() },
        {
          provide: SnapshotExecutionService,
          useValue: mockDeep<SnapshotExecutionService>(),
        },
        { provide: ConfigService, useValue: mockDeep<ConfigService>() },
        { provide: SchedulerRegistry, useValue: mockDeep<SchedulerRegistry>() },
      ],
    }).compile();

    service = module.get<SnapshotSchedulerService>(SnapshotSchedulerService);
    prisma = module.get(PrismaService);
    executionService = module.get(SnapshotExecutionService);
    configService = module.get(ConfigService);
    schedulerRegistry = module.get(SchedulerRegistry);

    configService.get.mockReturnValue('true');
  });

  describe('loadAndScheduleAll()', () => {
    it('debe cargar configs activas y programar jobs', async () => {
      prisma.snapshotConfig.findMany.mockResolvedValue([mockConfig]);

      await service.loadAndScheduleAll();

      expect(prisma.snapshotConfig.findMany).toHaveBeenCalledWith({
        where: { enabled: true },
      });
    });
  });

  describe('scheduleConfig()', () => {
    it('debe crear cron job correctamente', () => {
      service.scheduleConfig(mockConfig);

      expect(schedulerRegistry.addCronJob).toHaveBeenCalled();
    });
  });

  describe('unscheduleConfig()', () => {
    it('debe detener y eliminar job', () => {
      service.scheduleConfig(mockConfig);
      service.unscheduleConfig(mockConfig.id);

      expect(schedulerRegistry.deleteCronJob).toHaveBeenCalled();
    });
  });

  describe('reloadConfig() - Config activa', () => {
    it('debe reprogramar si la config está activa', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue(mockConfig);

      await service.reloadConfig(mockConfig.id);

      expect(prisma.snapshotConfig.findUnique).toHaveBeenCalledWith({
        where: { id: mockConfig.id },
      });
    });
  });

  describe('reloadConfig() - Config desactivada', () => {
    it('debe desprogramar si la config está desactivada', async () => {
      prisma.snapshotConfig.findUnique.mockResolvedValue({
        ...mockConfig,
        enabled: false,
      });

      await service.reloadConfig(mockConfig.id);

      expect(prisma.snapshotConfig.findUnique).toHaveBeenCalled();
    });
  });

  describe('getActiveJobs()', () => {
    it('debe retornar info correcta de jobs activos', () => {
      const jobs = service.getActiveJobs();

      expect(Array.isArray(jobs)).toBe(true);
    });
  });

  describe('onModuleInit()', () => {
    it('debe respetar SNAPSHOT_AUTOMATION_ENABLED=false', async () => {
      const testConfigService = { 
        get: jest.fn((key: string) => {
          if (key === 'SNAPSHOT_AUTOMATION_ENABLED') return 'false';
          return undefined;
        })
      } as any;
      const testPrisma = {
        snapshotConfig: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      } as any;
      const testSchedulerRegistry = {
        addCronJob: jest.fn(),
        deleteCronJob: jest.fn(),
        getCronJobs: jest.fn().mockReturnValue(new Map()),
      } as any;
      const testService = new SnapshotSchedulerService(
        testSchedulerRegistry,
        testPrisma,
        testConfigService,
        executionService as any,
      );

      await testService.onModuleInit();

      expect(testPrisma.snapshotConfig.findMany).not.toHaveBeenCalled();
    });
  });
});
