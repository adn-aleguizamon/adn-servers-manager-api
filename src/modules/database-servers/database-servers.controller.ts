import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiSecurity,
} from '@nestjs/swagger';
import { DatabaseServersService } from './database-servers.service';
import { CreateDatabaseServerDto } from './dto/create-database-server.dto';
import { UpdateDatabaseServerDto } from './dto/update-database-server.dto';
import { QueryDatabaseServersDto } from './dto/query-database-servers.dto';
import { GetConfigDto } from './dto/get-config.dto';
import { RegisterServerDto } from './dto/register-server.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';

@ApiTags('Database Servers')
@ApiBearerAuth()
@UseGuards(SsoAuthGuard)
@Controller('database-servers')
export class DatabaseServersController {
  constructor(
    private readonly databaseServersService: DatabaseServersService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new database server' })
  @ApiResponse({
    status: 201,
    description: 'Database server created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  create(@Body() createDto: CreateDatabaseServerDto) {
    return this.databaseServersService.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all database servers' })
  @ApiResponse({ status: 200, description: 'List of database servers' })
  findAll(@Query() query: QueryDatabaseServersDto) {
    return this.databaseServersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a database server by ID' })
  @ApiResponse({ status: 200, description: 'Database server found' })
  @ApiResponse({ status: 404, description: 'Database server not found' })
  findOne(@Param('id') id: string) {
    return this.databaseServersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a database server' })
  @ApiResponse({ status: 200, description: 'Database server updated' })
  @ApiResponse({ status: 404, description: 'Database server not found' })
  update(@Param('id') id: string, @Body() updateDto: UpdateDatabaseServerDto) {
    return this.databaseServersService.update(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a database server (soft delete)' })
  @ApiResponse({ status: 204, description: 'Database server deleted' })
  @ApiResponse({ status: 404, description: 'Database server not found' })
  remove(@Param('id') id: string) {
    return this.databaseServersService.remove(id);
  }

  @Post(':id/test-connection')
  @ApiOperation({ summary: 'Test connection to database server' })
  @ApiResponse({ status: 200, description: 'Connection test result' })
  testConnection(@Param('id') id: string) {
    return this.databaseServersService.testConnection(id);
  }

  @Post('get-config')
  @ApiOperation({
    summary: 'Get monitoring configuration for container auto-setup',
    description:
      'Returns server ID, API key, and database IDs for a container to auto-configure itself. Uses host and port to identify the server. No authentication required as host/port serve as identification.',
  })
  @ApiResponse({
    status: 200,
    description: 'Configuration retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        serverId: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
        apiKey: { type: 'string', example: 'sk_live_abc123...' },
        apiUrl: { type: 'string', example: 'https://qa.sm-api.apps-adn.com/api' },
        databases: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'sistemasadn' },
              id: { type: 'string', example: '660e8400-e29b-41d4-a716-446655440001' },
              envVar: { type: 'string', example: 'DBID_sistemasadn' },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Server not found' })
  getConfig(@Body() getConfigDto: GetConfigDto) {
    return this.databaseServersService.getConfigForContainer(getConfigDto);
  }

  @Post('register')
  @ApiOperation({
    summary: 'Auto-register or update database server from container',
    description:
      'Called by container entrypoint to auto-register itself. Creates server if not exists, discovers databases, and returns credentials. No authentication required.',
  })
  @ApiResponse({
    status: 201,
    description: 'Server registered/updated successfully',
    schema: {
      type: 'object',
      properties: {
        serverId: { type: 'string', example: '550e8400-e29b-41d4-a716-446655440000' },
        apiKey: { type: 'string', example: 'sk_live_abc123...' },
        apiUrl: { type: 'string', example: 'https://qa.sm-api.apps-adn.com/api' },
        isNew: { type: 'boolean', example: true },
        databases: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'sistemasadn' },
              id: { type: 'string', example: '660e8400-e29b-41d4-a716-446655440001' },
              envVar: { type: 'string', example: 'DBID_sistemasadn' },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  register(@Body() registerDto: RegisterServerDto) {
    return this.databaseServersService.registerServer(registerDto);
  }
}
