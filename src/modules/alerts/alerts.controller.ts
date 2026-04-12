import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { CreateAlertDto } from './dto/create-alert.dto';
import { QueryAlertsDto } from './dto/query-alerts.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@Controller('alerts')
@UseGuards(SsoAuthGuard)
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post()
  create(@Body() createDto: CreateAlertDto) {
    return this.alertsService.create(createDto);
  }

  @Get()
  findAll(@Query() query: QueryAlertsDto) {
    return this.alertsService.findAll(query);
  }

  @Get('statistics')
  getStatistics() {
    return this.alertsService.getStatistics();
  }

  @Patch(':id/acknowledge')
  acknowledge(@Param('id') id: string, @Body('userId') userId: string) {
    return this.alertsService.acknowledge(id, userId);
  }

  @Patch(':id/resolve')
  resolve(@Param('id') id: string, @Body('userId') userId: string) {
    return this.alertsService.resolve(id, userId);
  }
}
