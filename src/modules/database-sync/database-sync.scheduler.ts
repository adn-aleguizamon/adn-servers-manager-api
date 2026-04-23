import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DatabaseSyncService } from './database-sync.service';

@Injectable()
export class DatabaseSyncScheduler {
  private readonly logger = new Logger(DatabaseSyncScheduler.name);

  constructor(private databaseSyncService: DatabaseSyncService) {}

  @Cron('0 23 * * *', {
    name: 'database-sync',
    timeZone: 'America/Caracas',
  })
  async handleDailySync() {
    this.logger.log('Starting scheduled database synchronization');
    try {
      await this.databaseSyncService.syncAll('scheduler');
      this.logger.log('Scheduled database synchronization completed');
    } catch (error) {
      this.logger.error('Scheduled database synchronization failed:', error);
    }
  }
}
