import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { SnapshotExecutionService } from './snapshot-execution.service';
import { ExecutionQueryDto } from './dto/execution-query.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';

@ApiTags('snapshot-executions')
@Controller('snapshot-executions')
@UseGuards(SsoAuthGuard)
@ApiBearerAuth('JWT-auth')
export class SnapshotExecutionController {
  constructor(
    private readonly snapshotExecutionService: SnapshotExecutionService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Listar ejecuciones de snapshots',
    description:
      'Obtiene el historial de ejecuciones de snapshots con filtros y paginación',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de ejecuciones obtenida exitosamente',
  })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  async listExecutions(@Query() query: ExecutionQueryDto) {
    return this.snapshotExecutionService.findAll(query);
  }

  @Get('active')
  @ApiOperation({
    summary: 'Listar ejecuciones activas',
    description: 'Obtiene las ejecuciones de snapshots actualmente en curso',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de ejecuciones activas obtenida exitosamente',
  })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  async listActiveExecutions() {
    return this.snapshotExecutionService.findActive();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Obtener detalle de ejecución',
    description:
      'Obtiene el detalle completo de una ejecución de snapshot con sus logs',
  })
  @ApiParam({ name: 'id', description: 'ID de la ejecución', example: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Detalle de ejecución obtenido exitosamente',
  })
  @ApiNotFoundResponse({ description: 'Ejecución no encontrada' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  async getExecutionDetail(@Param('id') id: string) {
    const execution = await this.snapshotExecutionService.findOne(id);

    if (!execution) {
      throw new NotFoundException(`Ejecución con ID ${id} no encontrada`);
    }

    return execution;
  }
}
