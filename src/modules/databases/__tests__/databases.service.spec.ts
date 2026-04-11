import { Test, TestingModule } from '@nestjs/testing';
import { DatabasesService } from '../databases.service';
import { PrismaService } from '../../../database/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('DatabasesService', () => {
  let service: DatabasesService;
  let prisma: PrismaService;

  const mockPrismaService = {
    database: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    databaseServer: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabasesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DatabasesService>(DatabasesService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a database', async () => {
      const createDto = {
        serverId: 'server-uuid',
        databaseName: 'test_db',
      };

      const mockServer = {
        id: 'server-uuid',
        name: 'test-server',
        deletedAt: null,
      };
      const mockDatabase = { id: 'db-uuid', ...createDto };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(
        mockServer,
      );
      mockPrismaService.database.findFirst.mockResolvedValue(null);
      mockPrismaService.database.create.mockResolvedValue(mockDatabase);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(mockPrismaService.database.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException if server not found', async () => {
      const createDto = {
        serverId: 'invalid-uuid',
        databaseName: 'test_db',
      };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException if database already exists', async () => {
      const createDto = {
        serverId: 'server-uuid',
        databaseName: 'existing_db',
      };

      const mockServer = {
        id: 'server-uuid',
        name: 'test-server',
        deletedAt: null,
      };
      const mockExisting = { id: 'existing-uuid', databaseName: 'existing_db' };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(
        mockServer,
      );
      mockPrismaService.database.findFirst.mockResolvedValue(mockExisting);

      await expect(service.create(createDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated databases', async () => {
      const mockDatabases = [
        { id: '1', databaseName: 'db1', deletedAt: null },
        { id: '2', databaseName: 'db2', deletedAt: null },
      ];

      mockPrismaService.database.findMany.mockResolvedValue(mockDatabases);
      mockPrismaService.database.count.mockResolvedValue(2);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
    });

    it('should filter by serverId', async () => {
      mockPrismaService.database.findMany.mockResolvedValue([]);
      mockPrismaService.database.count.mockResolvedValue(0);

      await service.findAll({ serverId: 'server-uuid', page: 1, limit: 20 });

      expect(mockPrismaService.database.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            serverId: 'server-uuid',
          }),
        }),
      );
    });
  });

  describe('getStatistics', () => {
    it('should return database statistics', async () => {
      mockPrismaService.database.count
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(90)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(80)
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(95)
        .mockResolvedValueOnce(5);

      const result = await service.getStatistics();

      expect(result.total).toBe(100);
      expect(result.byStatus.active).toBe(90);
      expect(result.backupCoverage).toBe('95.00');
    });
  });
});
