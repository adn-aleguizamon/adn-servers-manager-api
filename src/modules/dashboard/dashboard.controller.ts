import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@Controller('dashboard')
@UseGuards(SsoAuthGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  getStats() {
    return this.dashboardService.getStats();
  }

  @Get('critical-databases')
  getCriticalDatabases() {
    return this.dashboardService.getCriticalDatabases();
  }

  @Get('recent-activity')
  getRecentActivity(@Query('limit') limit?: string) {
    const parsedLimit = limit ? parseInt(limit, 10) : 10;
    return this.dashboardService.getRecentActivity(parsedLimit);
  }
}
