import { Test, TestingModule } from '@nestjs/testing';
import { DatabasesController } from '../databases.controller';
import { DatabasesService } from '../databases.service';
import { SsoAuthGuard } from '../../../common/guards/sso-auth.guard';

describe('DatabasesController', () => {
  let controller: DatabasesController;
  let service: DatabasesService;

  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    updateBulk: jest.fn(),
    getStatistics: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DatabasesController],
      providers: [
        {
          provide: DatabasesService,
          useValue: mockService,
        },
      ],
    })
      .overrideGuard(SsoAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DatabasesController>(DatabasesController);
    service = module.get<DatabasesService>(DatabasesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a database', async () => {
      const createDto = {
        serverId: 'server-uuid',
        databaseName: 'test_db',
      };

      mockService.create.mockResolvedValue({ id: 'db-uuid', ...createDto });

      const result = await controller.create(createDto);

      expect(result).toBeDefined();
      expect(mockService.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return all databases', async () => {
      const mockResult = {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      };

      mockService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll({});

      expect(result).toEqual(mockResult);
      expect(mockService.findAll).toHaveBeenCalled();
    });
  });

  describe('getStatistics', () => {
    it('should return database statistics', async () => {
      const mockStats = {
        total: 100,
        byStatus: { active: 90, inactive: 10 },
        byHealth: { healthy: 80, warning: 15, critical: 5 },
        byBackup: { withBackup: 95, withoutBackup: 5 },
        backupCoverage: '95.00',
      };

      mockService.getStatistics.mockResolvedValue(mockStats);

      const result = await controller.getStatistics();

      expect(result).toEqual(mockStats);
      expect(mockService.getStatistics).toHaveBeenCalled();
    });
  });
});
