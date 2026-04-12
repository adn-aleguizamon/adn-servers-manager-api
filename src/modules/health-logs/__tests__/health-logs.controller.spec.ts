import { Test, TestingModule } from '@nestjs/testing';
import { HealthLogsController } from '../health-logs.controller';
import { HealthLogsService } from '../health-logs.service';
import { ApiKeyGuard } from '../../../common/guards/api-key.guard';
import { SsoAuthGuard } from '../../../common/guards/sso-auth.guard';

describe('HealthLogsController', () => {
  let controller: HealthLogsController;
  let service: HealthLogsService;

  const mockHealthLogsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    getStatistics: jest.fn(),
    getDatabasesWithIssues: jest.fn(),
  };

  const mockApiKeyGuard = {
    canActivate: jest.fn(() => true),
  };

  const mockSsoAuthGuard = {
    canActivate: jest.fn(() => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthLogsController],
      providers: [
        {
          provide: HealthLogsService,
          useValue: mockHealthLogsService,
        },
      ],
    })
      .overrideGuard(ApiKeyGuard)
      .useValue(mockApiKeyGuard)
      .overrideGuard(SsoAuthGuard)
      .useValue(mockSsoAuthGuard)
      .compile();

    controller = module.get<HealthLogsController>(HealthLogsController);
    service = module.get<HealthLogsService>(HealthLogsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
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

      const mockResult = { id: 'log-uuid', ...createDto };
      mockHealthLogsService.create.mockResolvedValue(mockResult);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockResult);
      expect(mockHealthLogsService.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return paginated health logs', async () => {
      const query = { page: 1, limit: 20 };
      const mockResult = {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      };

      mockHealthLogsService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(query);

      expect(result).toEqual(mockResult);
      expect(mockHealthLogsService.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('getStatistics', () => {
    it('should return health statistics', async () => {
      const mockStats = {
        total: 100,
        byStatus: { healthy: 85, warning: 10, critical: 3, failed: 2 },
        last24h: 50,
        avgDuration: 45,
        totalTablesChecked: 4500,
        totalTablesRepaired: 5,
        healthyRate: '85.00',
      };

      mockHealthLogsService.getStatistics.mockResolvedValue(mockStats);

      const result = await controller.getStatistics();

      expect(result).toEqual(mockStats);
      expect(mockHealthLogsService.getStatistics).toHaveBeenCalled();
    });
  });

  describe('getDatabasesWithIssues', () => {
    it('should return databases with issues', async () => {
      const mockIssues = [
        { id: 'log1', status: 'warning', database: { id: 'db1', databaseName: 'test' } },
      ];

      mockHealthLogsService.getDatabasesWithIssues.mockResolvedValue(mockIssues);

      const result = await controller.getDatabasesWithIssues();

      expect(result).toEqual(mockIssues);
      expect(mockHealthLogsService.getDatabasesWithIssues).toHaveBeenCalled();
    });
  });
});
