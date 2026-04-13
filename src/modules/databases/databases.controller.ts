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
import { DatabasesService } from './databases.service';
import { CreateDatabaseDto } from './dto/create-database.dto';
import { UpdateDatabaseDto } from './dto/update-database.dto';
import { QueryDatabasesDto } from './dto/query-databases.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@ApiTags('Databases')
@ApiBearerAuth()
@UseGuards(SsoAuthGuard)
@Controller('databases')
export class DatabasesController {
  constructor(private readonly databasesService: DatabasesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new database' })
  @ApiResponse({ status: 201, description: 'Database created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  create(@Body() createDto: CreateDatabaseDto) {
    return this.databasesService.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all databases' })
  @ApiResponse({ status: 200, description: 'List of databases' })
  findAll(@Query() query: QueryDatabasesDto) {
    return this.databasesService.findAll(query);
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get database statistics' })
  @ApiResponse({ status: 200, description: 'Database statistics' })
  getStatistics(@Query('serverId') serverId?: string) {
    return this.databasesService.getStatistics(serverId);
  }

  @Get('with-issues')
  @ApiOperation({ summary: 'Get databases with health issues' })
  @ApiResponse({ status: 200, description: 'List of databases with issues' })
  getDatabasesWithIssues() {
    return this.databasesService.findWithIssues();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a database by ID' })
  @ApiResponse({ status: 200, description: 'Database found' })
  @ApiResponse({ status: 404, description: 'Database not found' })
  findOne(@Param('id') id: string) {
    return this.databasesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a database' })
  @ApiResponse({ status: 200, description: 'Database updated' })
  @ApiResponse({ status: 404, description: 'Database not found' })
  update(@Param('id') id: string, @Body() updateDto: UpdateDatabaseDto) {
    return this.databasesService.update(id, updateDto);
  }

  @Patch('bulk/update')
  @ApiOperation({ summary: 'Update multiple databases' })
  @ApiResponse({ status: 200, description: 'Databases updated' })
  updateBulk(
    @Body() body: { ids: string[]; data: Partial<UpdateDatabaseDto> },
  ) {
    return this.databasesService.updateBulk(body.ids, body.data);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a database (soft delete)' })
  @ApiResponse({ status: 204, description: 'Database deleted' })
  @ApiResponse({ status: 404, description: 'Database not found' })
  remove(@Param('id') id: string) {
    return this.databasesService.remove(id);
  }
}
