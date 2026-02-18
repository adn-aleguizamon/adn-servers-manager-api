import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { SnapshotConfigService } from './snapshot-config.service';
import { CreateSnapshotConfigDto } from './dto/create-snapshot-config.dto';
import { UpdateSnapshotConfigDto } from './dto/update-snapshot-config.dto';

@Controller('snapshot-configs')
export class SnapshotConfigController {
  constructor(private readonly snapshotConfigService: SnapshotConfigService) {}

  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('enabled') enabled?: string,
    @Query('search') search?: string,
  ) {
    return this.snapshotConfigService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      enabled:
        enabled === 'true' ? true : enabled === 'false' ? false : undefined,
      search,
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.snapshotConfigService.findOne(id);
  }

  @Post()
  create(@Body() createDto: CreateSnapshotConfigDto) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.create(createDto, userEmail);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDto: UpdateSnapshotConfigDto) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.update(id, updateDto, userEmail);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.remove(id, userEmail);
  }

  @Patch(':id/toggle')
  toggle(@Param('id') id: string) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.toggle(id, userEmail);
  }
}
