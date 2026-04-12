import { Test, TestingModule } from '@nestjs/testing';
import { HealthLogsService } from '../health-logs.service';
import { PrismaService } from '../../../database/prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('HealthLogsService', () => {
  let service: HealthLogsService;
  let prisma: PrismaService;

  const mockPrismaService = {
    healthLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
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
        HealthLogsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<HealthLogsService>(HealthLogsService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a health log', async () => {
      const createDto = {
        databaseId: 'db-uuid',
        serverId: 'server-uuid',
        status: 'healthy',
        checkedAt: '2024-01-15T02:30:00Z',
        tablesChecked: 45,
        tablesOk: 45,
        source: 'container',
      };

      const mockDatabase = { id: 'db-uuid', deletedAt: null };
      const mockHealthLog = { id: 'log-uuid', ...createDto };

      mockPrismaService.database.findUnique.mockResolvedValue(mockDatabase);
      mockPrismaService.healthLog.create.mockResolvedValue(mockHealthLog);
      mockPrismaService.database.update.mockResolvedValue({});

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(mockPrismaService.healthLog.create).toHaveBeenCalled();
      expect(mockPrismaService.database.update).toHaveBeenCalledWith({
        where: { id: 'db-uuid' },
        data: {
          lastHealthCheckAt: expect.any(Date),
          healthStatus: 'healthy',
        },
      });
    });

    it('should throw BadRequestException if database not found', async () => {
      const createDto = {
        databaseId: 'invalid-uuid',
        serverId: 'server-uuid',
        status: 'healthy',
        checkedAt: '2024-01-15T02:30:00Z',
        source: 'container',
      };

      mockPrismaService.database.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('getStatistics', () => {
    it('should return health statistics', async () => {
      mockPrismaService.healthLog.count
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(85)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(50);

      mockPrismaService.healthLog.aggregate
        .mockResolvedValueOnce({ _avg: { duration: 45 } })
        .mockResolvedValueOnce({ _sum: { tablesChecked: 4500 } })
        .mockResolvedValueOnce({ _sum: { tablesRepaired: 5 } });

      const result = await service.getStatistics();

      expect(result.total).toBe(100);
      expect(result.byStatus.healthy).toBe(85);
      expect(result.healthyRate).toBe('85.00');
    });
  });

  describe('getDatabasesWithIssues', () => {
    it('should return databases with health issues', async () => {
      const mockLogs = [
        {
          id: 'log1',
          status: 'warning',
          database: {
            id: 'db1',
            databaseName: 'test_db',
            server: { id: 's1', name: 'server1' },
          },
        },
        {
          id: 'log2',
          status: 'critical',
          database: {
            id: 'db2',
            databaseName: 'prod_db',
            server: { id: 's2', name: 'server2' },
          },
        },
      ];

      mockPrismaService.healthLog.findMany.mockResolvedValue(mockLogs);

      const result = await service.getDatabasesWithIssues();

      expect(result).toHaveLength(2);
      expect(result[0].status).toBe('warning');
    });
  });
});
