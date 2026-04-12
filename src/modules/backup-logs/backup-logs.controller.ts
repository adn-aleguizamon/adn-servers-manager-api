import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
} from '@nestjs/swagger';
import { BackupLogsService } from './backup-logs.service';
import { CreateBackupLogDto } from './dto/create-backup-log.dto';
import { QueryBackupLogsDto } from './dto/query-backup-logs.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';

@ApiTags('Backup Logs')
@Controller('backup-logs')
export class BackupLogsController {
  constructor(private readonly backupLogsService: BackupLogsService) {}

  @Post()
  @UseGuards(ApiKeyGuard)
  @ApiHeader({ name: 'X-API-Key', description: 'API Key for authentication' })
  @ApiOperation({
    summary: 'Create a new backup log (from container or central system)',
  })
  @ApiResponse({ status: 201, description: 'Backup log created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@Body() createDto: CreateBackupLogDto) {
    return this.backupLogsService.create(createDto);
  }

  @Get()
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all backup logs' })
  @ApiResponse({ status: 200, description: 'List of backup logs' })
  findAll(@Query() query: QueryBackupLogsDto) {
    return this.backupLogsService.findAll(query);
  }

  @Get('statistics')
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get backup logs statistics' })
  @ApiResponse({ status: 200, description: 'Backup logs statistics' })
  getStatistics(
    @Query('databaseId') databaseId?: string,
    @Query('serverId') serverId?: string,
  ) {
    return this.backupLogsService.getStatistics(databaseId, serverId);
  }

  @Get(':id')
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a backup log by ID' })
  @ApiResponse({ status: 200, description: 'Backup log found' })
  @ApiResponse({ status: 404, description: 'Backup log not found' })
  findOne(@Param('id') id: string) {
    return this.backupLogsService.findOne(id);
  }
}
