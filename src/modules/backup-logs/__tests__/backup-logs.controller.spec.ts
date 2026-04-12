import { Test, TestingModule } from '@nestjs/testing';
import { BackupLogsController } from '../backup-logs.controller';
import { BackupLogsService } from '../backup-logs.service';
import { ApiKeyGuard } from '../../../common/guards/api-key.guard';
import { SsoAuthGuard } from '../../../common/guards/sso-auth.guard';

describe('BackupLogsController', () => {
  let controller: BackupLogsController;
  let service: BackupLogsService;

  const mockBackupLogsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    getStatistics: jest.fn(),
  };

  const mockApiKeyGuard = {
    canActivate: jest.fn(() => true),
  };

  const mockSsoAuthGuard = {
    canActivate: jest.fn(() => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BackupLogsController],
      providers: [
        {
          provide: BackupLogsService,
          useValue: mockBackupLogsService,
        },
      ],
    })
      .overrideGuard(ApiKeyGuard)
      .useValue(mockApiKeyGuard)
      .overrideGuard(SsoAuthGuard)
      .useValue(mockSsoAuthGuard)
      .compile();

    controller = module.get<BackupLogsController>(BackupLogsController);
    service = module.get<BackupLogsService>(BackupLogsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a backup log', async () => {
      const createDto = {
        databaseId: 'db-uuid',
        serverId: 'server-uuid',
        backupType: 'full',
        status: 'success',
        startedAt: '2024-01-15T02:00:00Z',
        source: 'container',
      };

      const mockResult = { id: 'log-uuid', ...createDto };
      mockBackupLogsService.create.mockResolvedValue(mockResult);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockResult);
      expect(mockBackupLogsService.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return paginated backup logs', async () => {
      const query = { page: 1, limit: 20 };
      const mockResult = {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      };

      mockBackupLogsService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(query);

      expect(result).toEqual(mockResult);
      expect(mockBackupLogsService.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('getStatistics', () => {
    it('should return backup statistics', async () => {
      const mockStats = {
        total: 100,
        byStatus: { successful: 90, failed: 8, partial: 2 },
        last24h: 50,
        avgDuration: 300,
        totalSize: '1000000',
        successRate: '90.00',
      };

      mockBackupLogsService.getStatistics.mockResolvedValue(mockStats);

      const result = await controller.getStatistics();

      expect(result).toEqual(mockStats);
      expect(mockBackupLogsService.getStatistics).toHaveBeenCalled();
    });
  });
});
