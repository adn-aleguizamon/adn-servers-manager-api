import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  UseGuards,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  BadGatewayException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiBadGatewayResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { NetcupServersService } from './netcup-servers.service';
import { NetcupSnapshotsService } from './netcup-snapshots.service';
import { PrismaService } from '../../database/prisma.service';
import { NetcupServer, NetcupSnapshot } from './types/netcup.types';

interface EnrichedServer extends NetcupServer {
  hasSnapshotConfig: boolean;
}

@ApiTags('netcup')
@Controller('netcup')
@UseGuards(SsoAuthGuard)
@ApiBearerAuth('JWT-auth')
export class NetcupProxyController {
  private readonly logger = new Logger(NetcupProxyController.name);

  constructor(
    private readonly netcupServersService: NetcupServersService,
    private readonly netcupSnapshotsService: NetcupSnapshotsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('servers')
  @ApiOperation({
    summary: 'Listar servidores Netcup',
    description:
      'Obtiene la lista de servidores disponibles en Netcup con indicador de configuración de snapshot',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de servidores obtenida exitosamente',
  })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  @ApiServiceUnavailableResponse({ description: 'Netcup no está conectado' })
  @ApiBadGatewayResponse({ description: 'Error al comunicarse con Netcup API' })
  async listServers(): Promise<{ data: EnrichedServer[] }> {
    this.logger.log('Listando servidores de Netcup con enriquecimiento local');

    try {
      const [servers, configs] = await Promise.all([
        this.netcupServersService.listServers(),
        this.prisma.snapshotConfig.findMany({
          select: { netcupServerId: true },
        }),
      ]);

      const configuredServerIds = new Set(configs.map((c) => c.netcupServerId));

      const enrichedServers: EnrichedServer[] = servers.map((server) => ({
        ...server,
        hasSnapshotConfig: configuredServerIds.has(server.id),
      }));

      this.logger.log(
        `${enrichedServers.length} servidores obtenidos, ${configuredServerIds.size} con configuración de snapshot`,
      );

      return { data: enrichedServers };
    } catch (error) {
      this.handleNetcupError(error, 'listar servidores');
    }
  }

  @Get('servers/:id')
  @ApiOperation({
    summary: 'Obtener detalle de servidor',
    description:
      'Obtiene la información detallada de un servidor Netcup específico',
  })
  @ApiParam({
    name: 'id',
    description: 'ID del servidor Netcup',
    example: 831117,
  })
  @ApiResponse({
    status: 200,
    description: 'Detalle del servidor obtenido exitosamente',
  })
  @ApiNotFoundResponse({ description: 'Servidor no encontrado' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  @ApiServiceUnavailableResponse({ description: 'Netcup no está conectado' })
  @ApiBadGatewayResponse({ description: 'Error al comunicarse con Netcup API' })
  async getServer(
    @Param('id', ParseIntPipe) serverId: number,
  ): Promise<NetcupServer> {
    this.logger.log(`Obteniendo detalle del servidor ${serverId}`);

    try {
      const server = await this.netcupServersService.getServer(serverId);
      this.logger.log(`Detalle del servidor ${serverId} obtenido exitosamente`);
      return server;
    } catch (error) {
      this.handleNetcupError(error, `obtener servidor ${serverId}`);
    }
  }

  @Get('servers/:serverId/snapshots')
  @ApiOperation({
    summary: 'Listar snapshots de servidor',
    description:
      'Obtiene la lista de snapshots existentes de un servidor Netcup',
  })
  @ApiParam({
    name: 'serverId',
    description: 'ID del servidor Netcup',
    example: 831117,
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de snapshots obtenida exitosamente',
  })
  @ApiNotFoundResponse({ description: 'Servidor no encontrado' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  @ApiServiceUnavailableResponse({ description: 'Netcup no está conectado' })
  @ApiBadGatewayResponse({ description: 'Error al comunicarse con Netcup API' })
  async listSnapshots(
    @Param('serverId', ParseIntPipe) serverId: number,
  ): Promise<{ data: NetcupSnapshot[] }> {
    this.logger.log(`Listando snapshots del servidor ${serverId}`);

    try {
      const snapshots =
        await this.netcupSnapshotsService.listSnapshots(serverId);
      this.logger.log(
        `${snapshots.length} snapshots obtenidos para servidor ${serverId}`,
      );
      return { data: snapshots };
    } catch (error) {
      this.handleNetcupError(
        error,
        `listar snapshots del servidor ${serverId}`,
      );
    }
  }

  private handleNetcupError(error: unknown, action: string): never {
    this.logger.error(
      `Error al ${action}:`,
      error instanceof Error ? error.stack : JSON.stringify(error),
    );

    const errorMessage =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : JSON.stringify(error);

    if (errorMessage.includes('no está conectado')) {
      throw new ServiceUnavailableException(
        'Netcup no está conectado. Por favor, autentique la conexión OAuth con Netcup.',
      );
    }

    const status =
      typeof error === 'object' &&
      error !== null &&
      'response' in error &&
      typeof error.response === 'object' &&
      error.response !== null &&
      'status' in error.response
        ? (error.response.status as number)
        : undefined;

    if (status === 404) {
      throw new NotFoundException(`El recurso solicitado no existe en Netcup`);
    }

    const errorCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? (error.code as string)
        : undefined;

    if ((status && status >= 500) || errorCode === 'ECONNREFUSED') {
      throw new BadGatewayException(
        'Error al comunicarse con la API de Netcup. Por favor, intente nuevamente.',
      );
    }

    if (status === 401 || status === 403) {
      throw new ServiceUnavailableException(
        'Error de autenticación con Netcup. Por favor, reconecte la cuenta.',
      );
    }

    throw new BadGatewayException(
      `Error inesperado al comunicarse con Netcup: ${errorMessage}`,
    );
  }
}
