import { Test, TestingModule } from '@nestjs/testing';
import { InventoryController } from '../inventory.controller';
import { InventoryService } from '../inventory.service';
import { SsoAuthGuard } from '../../../common/guards/sso-auth.guard';

describe('InventoryController', () => {
  let controller: InventoryController;
  let service: InventoryService;

  const mockInventoryService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    getLatest: jest.fn(),
  };

  const mockSsoAuthGuard = {
    canActivate: jest.fn(() => true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [
        {
          provide: InventoryService,
          useValue: mockInventoryService,
        },
      ],
    })
      .overrideGuard(SsoAuthGuard)
      .useValue(mockSsoAuthGuard)
      .compile();

    controller = module.get<InventoryController>(InventoryController);
    service = module.get<InventoryService>(InventoryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create an inventory cycle', async () => {
      const createDto = {
        inventoryDate: '2024-01-15',
        triggeredBy: 'manual',
      };

      const mockResult = {
        id: 'cycle-uuid',
        inventoryDate: new Date('2024-01-15'),
        status: 'pending',
      };

      mockInventoryService.create.mockResolvedValue(mockResult);

      const result = await controller.create(createDto);

      expect(result).toEqual(mockResult);
      expect(mockInventoryService.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return paginated inventory cycles', async () => {
      const query = { page: 1, limit: 20 };
      const mockResult = {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      };

      mockInventoryService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(query);

      expect(result).toEqual(mockResult);
      expect(mockInventoryService.findAll).toHaveBeenCalledWith(query);
    });
  });

  describe('getLatest', () => {
    it('should return the latest inventory cycle', async () => {
      const mockCycle = {
        id: 'latest-uuid',
        inventoryDate: new Date('2024-01-15'),
        status: 'completed',
      };

      mockInventoryService.getLatest.mockResolvedValue(mockCycle);

      const result = await controller.getLatest();

      expect(result).toEqual(mockCycle);
      expect(mockInventoryService.getLatest).toHaveBeenCalled();
    });
  });
});
