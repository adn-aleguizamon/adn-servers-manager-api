import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { CreateInventoryCycleDto } from './dto/create-inventory-cycle.dto';
import { QueryInventoryCyclesDto } from './dto/query-inventory-cycles.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(SsoAuthGuard)
@Controller('inventory/cycles')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  @ApiOperation({ summary: 'Create and execute a new inventory cycle' })
  @ApiResponse({ status: 201, description: 'Inventory cycle created and started' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  create(@Body() createDto: CreateInventoryCycleDto) {
    return this.inventoryService.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all inventory cycles' })
  @ApiResponse({ status: 200, description: 'List of inventory cycles' })
  findAll(@Query() query: QueryInventoryCyclesDto) {
    return this.inventoryService.findAll(query);
  }

  @Get('latest')
  @ApiOperation({ summary: 'Get the latest inventory cycle' })
  @ApiResponse({ status: 200, description: 'Latest inventory cycle' })
  getLatest() {
    return this.inventoryService.getLatest();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an inventory cycle by ID with details' })
  @ApiResponse({ status: 200, description: 'Inventory cycle found' })
  @ApiResponse({ status: 404, description: 'Inventory cycle not found' })
  findOne(@Param('id') id: string) {
    return this.inventoryService.findOne(id);
  }
}
