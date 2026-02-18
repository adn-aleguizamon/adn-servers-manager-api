import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { DatabaseHealthIndicator } from './indicators/database.health';
import { NetcupApiHealthIndicator } from './indicators/netcup-api.health';
import { SchedulerHealthIndicator } from './indicators/scheduler.health';

@ApiTags('Health')
@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
    private readonly netcupApi: NetcupApiHealthIndicator,
    private readonly scheduler: SchedulerHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Health check del servicio' })
  @ApiResponse({
    status: 200,
    description: 'Servicio funcionando correctamente',
  })
  @ApiResponse({
    status: 503,
    description: 'Servicio no disponible',
  })
  check() {
    return this.health.check([
      () => this.database.isHealthy('database'),
      () => this.netcupApi.isHealthy('netcupApi'),
      () => this.scheduler.isHealthy('scheduler'),
    ]);
  }
}
