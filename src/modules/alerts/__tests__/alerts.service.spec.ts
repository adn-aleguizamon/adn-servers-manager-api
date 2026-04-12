/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Test, TestingModule } from '@nestjs/testing';
import { AlertsService } from '../alerts.service';
import { PrismaService } from '../../../database/prisma.service';

describe('AlertsService', () => {
  let service: AlertsService;

  const mockPrismaService = {
    alert: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<AlertsService>(AlertsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create an alert', async () => {
      const createDto = {
        type: 'backup_missing',
        severity: 'critical',
        title: 'Backup faltante',
        message: 'La base de datos no tiene backup',
        databaseId: 'db-uuid',
      };

      const expectedResult = {
        id: 'alert-uuid',
        ...createDto,
        status: 'active',
        createdAt: new Date(),
        database: null,
        server: null,
      };

      mockPrismaService.alert.create.mockResolvedValue(expectedResult as any);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(mockPrismaService.alert.create).toHaveBeenCalledWith({
        data: createDto,
        include: {
          database: { select: { id: true, databaseName: true } },
          server: { select: { id: true, name: true } },
        },
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated alerts', async () => {
      const mockAlerts = [
        {
          id: '1',
          type: 'backup_missing',
          severity: 'critical',
          status: 'active',
        },
        {
          id: '2',
          type: 'health_warning',
          severity: 'medium',
          status: 'active',
        },
      ];

      mockPrismaService.alert.findMany.mockResolvedValue(mockAlerts);
      mockPrismaService.alert.count.mockResolvedValue(2);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(mockPrismaService.alert.findMany).toHaveBeenCalled();
    });

    it('should filter alerts by type', async () => {
      mockPrismaService.alert.findMany.mockResolvedValue([]);
      mockPrismaService.alert.count.mockResolvedValue(0);

      await service.findAll({ type: 'backup_missing' });

      expect(mockPrismaService.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { type: 'backup_missing' },
        }),
      );
    });
  });

  describe('acknowledge', () => {
    it('should acknowledge an alert', async () => {
      const alertId = 'alert-uuid';
      const userId = 'user@example.com';

      const expectedResult = {
        id: alertId,
        status: 'acknowledged',
        viewedAt: expect.any(Date),
        viewedBy: userId,
      };

      mockPrismaService.alert.update.mockResolvedValue(expectedResult as any);

      const result = await service.acknowledge(alertId, userId);

      expect(result.status).toBe('acknowledged');

      expect(mockPrismaService.alert.update).toHaveBeenCalledWith({
        where: { id: alertId },
        data: {
          status: 'acknowledged',
          viewedAt: expect.any(Date),
          viewedBy: userId,
        },
      });
    });
  });

  describe('resolve', () => {
    it('should resolve an alert', async () => {
      const alertId = 'alert-uuid';
      const userId = 'user@example.com';

      const expectedResult = {
        id: alertId,
        status: 'resolved',
        resolvedAt: expect.any(Date),
        resolvedBy: userId,
      };

      mockPrismaService.alert.update.mockResolvedValue(expectedResult as any);

      const result = await service.resolve(alertId, userId);

      expect(result.status).toBe('resolved');

      expect(mockPrismaService.alert.update).toHaveBeenCalledWith({
        where: { id: alertId },
        data: {
          status: 'resolved',
          resolvedAt: expect.any(Date),
          resolvedBy: userId,
        },
      });
    });
  });

  describe('getStatistics', () => {
    it('should return alert statistics', async () => {
      mockPrismaService.alert.count
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(50)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(20);

      const result = await service.getStatistics();

      expect(result).toEqual({
        total: 100,
        active: 50,
        critical: 10,
        high: 20,
      });
    });
  });
});
