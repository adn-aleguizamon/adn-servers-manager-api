import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
  ApiParam,
  ApiQuery,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { SnapshotConfigService } from './snapshot-config.service';
import { CreateSnapshotConfigDto } from './dto/create-snapshot-config.dto';
import { UpdateSnapshotConfigDto } from './dto/update-snapshot-config.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@ApiTags('snapshot-configs')
@Controller('snapshot-configs')
@UseGuards(SsoAuthGuard)
@ApiBearerAuth('JWT-auth')
export class SnapshotConfigController {
  constructor(private readonly snapshotConfigService: SnapshotConfigService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar configuraciones de snapshots',
    description:
      'Obtiene todas las configuraciones de snapshots automáticos con paginación y filtros',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Número de página',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Resultados por página',
    example: 20,
  })
  @ApiQuery({
    name: 'enabled',
    required: false,
    description: 'Filtrar por estado (true/false)',
    example: 'true',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Buscar por nombre de servidor',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de configuraciones obtenida exitosamente',
  })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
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
  @ApiOperation({
    summary: 'Obtener configuración específica',
    description:
      'Obtiene una configuración de snapshot por ID con su historial reciente',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la configuración',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Configuración obtenida exitosamente',
  })
  @ApiNotFoundResponse({ description: 'Configuración no encontrada' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  findOne(@Param('id') id: string) {
    return this.snapshotConfigService.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary: 'Crear configuración de snapshot',
    description:
      'Crea una nueva configuración de snapshot automático para un servidor Netcup',
  })
  @ApiResponse({
    status: 201,
    description: 'Configuración creada exitosamente',
  })
  @ApiBadRequestResponse({
    description: 'Datos inválidos o servidor ya tiene configuración',
  })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  create(@Body() createDto: CreateSnapshotConfigDto) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.create(createDto, userEmail);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Actualizar configuración',
    description: 'Actualiza una configuración de snapshot existente',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la configuración',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Configuración actualizada exitosamente',
  })
  @ApiNotFoundResponse({ description: 'Configuración no encontrada' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  update(@Param('id') id: string, @Body() updateDto: UpdateSnapshotConfigDto) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.update(id, updateDto, userEmail);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Eliminar configuración',
    description:
      'Elimina una configuración de snapshot y cancela ejecuciones en curso',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la configuración',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Configuración eliminada exitosamente',
  })
  @ApiNotFoundResponse({ description: 'Configuración no encontrada' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  remove(@Param('id') id: string) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.remove(id, userEmail);
  }

  @Patch(':id/toggle')
  @ApiOperation({
    summary: 'Habilitar/deshabilitar configuración',
    description: 'Pausa o reanuda la automatización de snapshots',
  })
  @ApiParam({
    name: 'id',
    description: 'ID de la configuración',
    example: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado de configuración actualizado',
  })
  @ApiNotFoundResponse({ description: 'Configuración no encontrada' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  toggle(@Param('id') id: string) {
    const userEmail = 'admin@adn.com';
    return this.snapshotConfigService.toggle(id, userEmail);
  }
}
