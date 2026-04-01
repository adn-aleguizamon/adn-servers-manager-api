import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Query,
  Patch,
} from '@nestjs/common';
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
  findAllContainers(
    @Query('serverId') serverId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return this.containerCreationService.findAllContainers(
      serverId,
      search,
      pageNum,
      limitNum,
      sortBy,
      sortOrder,
    );
  }

  @Post('containers/:id/ping')
  pingContainer(@Param('id') id: string) {
    return this.containerCreationService.pingContainer(id);
  }

  @Post('containers/:id/health-check')
  healthCheckContainer(@Param('id') id: string) {
    return this.containerCreationService.healthCheckContainer(id);
  }

  @Post('containers/:id/update-config')
  updateContainerConfig(@Param('id') id: string) {
    return this.containerCreationService.updateContainerConfig(id);
  }

  @Post('sync/:serverId')
  syncContainers(@Param('serverId') serverId: string) {
    return this.containerSyncService.syncContainersFromServer(serverId);
  }

  @Post('scan/:serverId')
  scanContainers(@Param('serverId') serverId: string) {
    return this.containerSyncService.scanContainersFromServer(serverId);
  }

  @Post('import-containers')
  importContainers(@Body() data: { serverId: string; containerIds: string[] }) {
    return this.containerSyncService.importContainers(
      data.serverId,
      data.containerIds,
    );
  }

  @Delete('containers/:id')
  deleteContainer(@Param('id') id: string) {
    return this.containerCreationService.deleteContainer(id);
  }

  @Patch('containers/:id/update')
  updateContainer(
    @Param('id') id: string,
    @Body() updateDto: { memoryLimit: string; mycnfContent: string },
  ) {
    return this.containerCreationService.updateContainer(id, updateDto);
  }
}
