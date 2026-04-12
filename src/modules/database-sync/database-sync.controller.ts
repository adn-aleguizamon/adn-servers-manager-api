import { Controller, Post, UseGuards, Sse } from '@nestjs/common';
import { DatabaseSyncService } from './database-sync.service';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Observable, fromEvent, map } from 'rxjs';

@Controller('database-sync')
@UseGuards(SsoAuthGuard)
export class DatabaseSyncController {
  constructor(
    private readonly databaseSyncService: DatabaseSyncService,
    private eventEmitter: EventEmitter2,
  ) {}

  @Post('sync')
  async syncManual() {
    return await this.databaseSyncService.syncAll('manual');
  }

  @Sse('progress')
  streamProgress(): Observable<MessageEvent> {
    return fromEvent(this.eventEmitter, 'database-sync.progress').pipe(
      map((data) => ({ data } as MessageEvent)),
    );
  }
}
