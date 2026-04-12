import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { HealthLogsService } from './health-logs.service';
import { CreateHealthLogDto } from './dto/create-health-log.dto';
import { QueryHealthLogsDto } from './dto/query-health-logs.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';

@ApiTags('Health Logs')
@Controller('health-logs')
export class HealthLogsController {
  constructor(private readonly healthLogsService: HealthLogsService) {}

  @Post()
  @UseGuards(ApiKeyGuard)
  @ApiHeader({ name: 'X-API-Key', description: 'API Key for authentication' })
  @ApiOperation({ summary: 'Create a new health log (from container or central system)' })
  @ApiResponse({ status: 201, description: 'Health log created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  create(@Body() createDto: CreateHealthLogDto) {
    return this.healthLogsService.create(createDto);
  }

  @Get()
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all health logs' })
  @ApiResponse({ status: 200, description: 'List of health logs' })
  findAll(@Query() query: QueryHealthLogsDto) {
    return this.healthLogsService.findAll(query);
  }

  @Get('statistics')
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get health logs statistics' })
  @ApiResponse({ status: 200, description: 'Health logs statistics' })
  getStatistics(
    @Query('databaseId') databaseId?: string,
    @Query('serverId') serverId?: string,
  ) {
    return this.healthLogsService.getStatistics(databaseId, serverId);
  }

  @Get('databases-with-issues')
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get databases with health issues' })
  @ApiResponse({ status: 200, description: 'Databases with issues' })
  getDatabasesWithIssues() {
    return this.healthLogsService.getDatabasesWithIssues();
  }

  @Get(':id')
  @UseGuards(SsoAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a health log by ID' })
  @ApiResponse({ status: 200, description: 'Health log found' })
  @ApiResponse({ status: 404, description: 'Health log not found' })
  findOne(@Param('id') id: string) {
    return this.healthLogsService.findOne(id);
  }
}
