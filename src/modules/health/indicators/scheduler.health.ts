import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult } from '@nestjs/terminus';

@Injectable()
export class SchedulerHealthIndicator extends HealthIndicator {
  isHealthy(key: string): HealthIndicatorResult {
    return this.getStatus(key, true, {
      activeJobs: 0,
      note: 'Scheduler will be implemented in B-017',
    });
  }
}
