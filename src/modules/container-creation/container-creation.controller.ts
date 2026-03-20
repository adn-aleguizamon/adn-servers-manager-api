import { Controller, Get, Post, Body, Param, Delete, Query } from '@nestjs/common';
import { ContainerCreationService } from './container-creation.service';
import { ContainerSyncService } from './services/container-sync.service';
import { CreateBatchDto } from './dto/create-batch.dto';

@Controller('container-creation')
export class ContainerCreationController {
  constructor(
    private readonly containerCreationService: ContainerCreationService,
    private readonly containerSyncService: ContainerSyncService,
  ) {}

  @Post('batch')
  createBatch(@Body() createBatchDto: CreateBatchDto) {
    return this.containerCreationService.createBatch(createBatchDto);
  }

  @Get('jobs')
  findAllJobs(@Query('serverId') serverId?: string) {
    return this.containerCreationService.findAllJobs(serverId);
  }

  @Get('jobs/:id')
  findOneJob(@Param('id') id: string) {
    return this.containerCreationService.findOneJob(id);
  }

  @Get('jobs/:id/logs')
  getJobLogs(@Param('id') id: string) {
    return this.containerCreationService.getJobLogs(id);
  }

  @Delete('jobs/:id')
  cancelJob(@Param('id') id: string) {
    return this.containerCreationService.cancelJob(id);
  }

  @Get('containers')
  findAllContainers(@Query('serverId') serverId?: string) {
    return this.containerCreationService.findAllContainers(serverId);
  }

  @Post('sync/:serverId')
  syncContainers(@Param('serverId') serverId: string) {
    return this.containerSyncService.syncContainersFromServer(serverId);
  }
}
