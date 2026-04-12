import { Test, TestingModule } from '@nestjs/testing';
import { InventoryService } from '../inventory.service';
import { PrismaService } from '../../../database/prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('InventoryService', () => {
  let service: InventoryService;
  let prisma: PrismaService;

  const mockPrismaService = {
    inventoryCycle: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    database: {
      findMany: jest.fn(),
    },
    backupLog: {
      findFirst: jest.fn(),
    },
    healthLog: {
      findFirst: jest.fn(),
    },
    inventoryDetail: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create an inventory cycle', async () => {
      const createDto = {
        inventoryDate: '2024-01-15',
        triggeredBy: 'manual',
      };

      mockPrismaService.inventoryCycle.findUnique.mockResolvedValue(null);
      mockPrismaService.inventoryCycle.create.mockResolvedValue({
        id: 'cycle-uuid',
        inventoryDate: new Date('2024-01-15'),
        status: 'pending',
      });

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(result.status).toBe('pending');
      expect(mockPrismaService.inventoryCycle.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException if cycle already exists', async () => {
      const createDto = {
        inventoryDate: '2024-01-15',
      };

      mockPrismaService.inventoryCycle.findUnique.mockResolvedValue({
        id: 'existing-uuid',
      });

      await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll', () => {
    it('should return paginated inventory cycles', async () => {
      const mockCycles = [
        { id: '1', inventoryDate: new Date('2024-01-15'), status: 'completed' },
        { id: '2', inventoryDate: new Date('2024-01-14'), status: 'completed' },
      ];

      mockPrismaService.inventoryCycle.findMany.mockResolvedValue(mockCycles);
      mockPrismaService.inventoryCycle.count.mockResolvedValue(2);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
    });
  });

  describe('getLatest', () => {
    it('should return the latest inventory cycle', async () => {
      const mockCycle = {
        id: 'latest-uuid',
        inventoryDate: new Date('2024-01-15'),
        status: 'completed',
      };

      mockPrismaService.inventoryCycle.findFirst.mockResolvedValue(mockCycle);

      const result = await service.getLatest();

      expect(result).toEqual(mockCycle);
      expect(mockPrismaService.inventoryCycle.findFirst).toHaveBeenCalledWith({
        orderBy: { inventoryDate: 'desc' },
      });
    });
  });
});
