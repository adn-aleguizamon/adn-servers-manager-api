import { Controller, Post, UseGuards, Sse, Query, MessageEvent, Logger } from '@nestjs/common';
import { DatabaseSyncService } from './database-sync.service';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Observable, fromEvent, map, filter, tap } from 'rxjs';

@Controller('database-sync')
export class DatabaseSyncController {
  private readonly logger = new Logger(DatabaseSyncController.name);

  constructor(
    private readonly databaseSyncService: DatabaseSyncService,
    private eventEmitter: EventEmitter2,
  ) {}

  @Post('sync')
  @UseGuards(SsoAuthGuard)
  async syncManual(
    @Query('syncId') syncId?: string,
    @Query('serverId') serverId?: string,
  ) {
    return await this.databaseSyncService.syncAll('manual', syncId, serverId);
  }

  @Sse('progress')
  streamProgress(@Query('syncId') syncId?: string): Observable<MessageEvent> {
    this.logger.log(`SSE connection established for syncId: ${syncId || 'all'}`);
    return fromEvent(this.eventEmitter, 'database-sync.progress').pipe(
      filter((data: any) => !syncId || data.syncId === syncId),
      tap((data: any) => {
        this.logger.debug(`Sending SSE event for syncId: ${data.syncId}`);
      }),
      map((data) => {
        return { data } as MessageEvent;
      }),
    );
  }
}
