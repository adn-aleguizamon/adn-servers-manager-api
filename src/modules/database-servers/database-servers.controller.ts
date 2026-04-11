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
} from '@nestjs/swagger';
import { DatabaseServersService } from './database-servers.service';
import { CreateDatabaseServerDto } from './dto/create-database-server.dto';
import { UpdateDatabaseServerDto } from './dto/update-database-server.dto';
import { QueryDatabaseServersDto } from './dto/query-database-servers.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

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
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateDatabaseServerDto,
  ) {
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
}
