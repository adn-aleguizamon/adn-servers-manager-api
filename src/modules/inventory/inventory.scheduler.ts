import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InventoryService } from './inventory.service';

@Injectable()
export class InventoryScheduler {
  private readonly logger = new Logger(InventoryScheduler.name);

  constructor(private inventoryService: InventoryService) {}

  @Cron('0 8 * * *', {
    name: 'daily-inventory',
    timeZone: 'America/Caracas',
  })
  async handleDailyInventory() {
    this.logger.log('Starting scheduled daily inventory');
    
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const existing = await this.inventoryService.findByDate(today);
      
      if (existing) {
        this.logger.warn(`Inventory for ${today} already exists, skipping`);
        return;
      }

      const result = await this.inventoryService.create({
        inventoryDate: today,
        triggeredBy: 'scheduler',
      });

      this.logger.log(`Daily inventory completed successfully: ${result.id}`);
    } catch (error) {
      this.logger.error('Daily inventory failed:', error);
    }
  }

  @Cron('0 3 * * 0', {
    name: 'cleanup-old-inventories',
    timeZone: 'America/Caracas',
  })
  async handleCleanup() {
    this.logger.log('Starting cleanup of old inventories');
    
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 90);

      const deleted = await this.inventoryService.deleteOldInventories(cutoffDate);
      
      this.logger.log(`Cleanup completed: ${deleted} old inventories deleted`);
    } catch (error) {
      this.logger.error('Cleanup failed:', error);
    }
  }
}
