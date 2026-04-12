import { Test, TestingModule } from '@nestjs/testing';
import { BackupLogsService } from '../backup-logs.service';
import { PrismaService } from '../../../database/prisma.service';

describe('BackupLogsService', () => {
  let service: BackupLogsService;
  let prisma: PrismaService;

  const mockPrismaService = {
    backupLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    database: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BackupLogsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<BackupLogsService>(BackupLogsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a backup log', async () => {
      const createDto = {
        databaseId: 'db-uuid',
        serverId: 'server-uuid',
        backupType: 'full',
        status: 'success',
        startedAt: '2024-01-15T02:00:00Z',
        completedAt: '2024-01-15T02:05:00Z',
        source: 'container',
      };

      const mockDatabase = { id: 'db-uuid', deletedAt: null };
      const mockBackupLog = { id: 'log-uuid', ...createDto };

      mockPrismaService.database.findUnique.mockResolvedValue(mockDatabase);
      mockPrismaService.backupLog.create.mockResolvedValue(mockBackupLog);
      mockPrismaService.database.update.mockResolvedValue({});

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(mockPrismaService.backupLog.create).toHaveBeenCalled();
      expect(mockPrismaService.database.update).toHaveBeenCalled();
    });

    it('should calculate duration if not provided', async () => {
      const createDto = {
        databaseId: 'db-uuid',
        serverId: 'server-uuid',
        backupType: 'full',
        status: 'success',
        startedAt: '2024-01-15T02:00:00Z',
        completedAt: '2024-01-15T02:05:00Z',
        source: 'container',
      };

      const mockDatabase = { id: 'db-uuid', deletedAt: null };

      mockPrismaService.database.findUnique.mockResolvedValue(mockDatabase);
      mockPrismaService.backupLog.create.mockResolvedValue({});
      mockPrismaService.database.update.mockResolvedValue({});

      await service.create(createDto);

      expect(mockPrismaService.backupLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            duration: 300,
          }),
        }),
      );
    });
  });

  describe('getStatistics', () => {
    it('should return backup statistics', async () => {
      mockPrismaService.backupLog.count
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(90)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(50);

      mockPrismaService.backupLog.aggregate
        .mockResolvedValueOnce({ _avg: { duration: 300 } })
        .mockResolvedValueOnce({ _sum: { backupSize: BigInt(1000000) } });

      const result = await service.getStatistics();

      expect(result.total).toBe(100);
      expect(result.byStatus.successful).toBe(90);
      expect(result.successRate).toBe('90.00');
    });
  });
});
