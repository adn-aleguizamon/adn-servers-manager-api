import { Test, TestingModule } from '@nestjs/testing';
import { InventoryScheduler } from '../inventory.scheduler';
import { InventoryService } from '../inventory.service';

describe('InventoryScheduler', () => {
  let scheduler: InventoryScheduler;
  let service: InventoryService;

  const mockInventoryService = {
    findByDate: jest.fn(),
    create: jest.fn(),
    deleteOldInventories: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryScheduler,
        {
          provide: InventoryService,
          useValue: mockInventoryService,
        },
      ],
    }).compile();

    scheduler = module.get<InventoryScheduler>(InventoryScheduler);
    service = module.get<InventoryService>(InventoryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleDailyInventory', () => {
    it('should create inventory if not exists', async () => {
      mockInventoryService.findByDate.mockResolvedValue(null);
      mockInventoryService.create.mockResolvedValue({
        id: 'cycle-uuid',
        status: 'pending',
      });

      await scheduler.handleDailyInventory();

      expect(mockInventoryService.findByDate).toHaveBeenCalled();
      expect(mockInventoryService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          triggeredBy: 'scheduler',
        })
      );
    });

    it('should skip if inventory already exists', async () => {
      mockInventoryService.findByDate.mockResolvedValue({
        id: 'existing-uuid',
      });

      await scheduler.handleDailyInventory();

      expect(mockInventoryService.findByDate).toHaveBeenCalled();
      expect(mockInventoryService.create).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      mockInventoryService.findByDate.mockRejectedValue(
        new Error('Database error')
      );

      await expect(scheduler.handleDailyInventory()).resolves.not.toThrow();
    });
  });

  describe('handleCleanup', () => {
    it('should delete old inventories', async () => {
      mockInventoryService.deleteOldInventories.mockResolvedValue(10);

      await scheduler.handleCleanup();

      expect(mockInventoryService.deleteOldInventories).toHaveBeenCalledWith(
        expect.any(Date)
      );
    });

    it('should handle cleanup errors gracefully', async () => {
      mockInventoryService.deleteOldInventories.mockRejectedValue(
        new Error('Cleanup error')
      );

      await expect(scheduler.handleCleanup()).resolves.not.toThrow();
    });
  });
});
