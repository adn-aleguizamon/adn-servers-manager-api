import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { NetcupAuthService } from './netcup-auth.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';
import {
  DeviceFlowStartResponseDto,
  DeviceFlowCompleteDto,
  DeviceFlowCompleteResponseDto,
  AuthStatusResponseDto,
} from './dto';

@ApiTags('Netcup Auth')
@Controller('netcup/auth')
@UseGuards(SsoAuthGuard, RolesGuard)
@ApiBearerAuth()
export class NetcupAuthController {
  constructor(
    private readonly netcupAuthService: NetcupAuthService,
    private readonly auditLogService: AuditLogService,
  ) {}

  @Get('status')
  @Roles('admin')
  @ApiOperation({ summary: 'Obtener estado de la conexión OAuth con Netcup' })
  @ApiResponse({
    status: 200,
    description: 'Estado de la conexión',
    type: AuthStatusResponseDto,
  })
  async getAuthStatus(): Promise<AuthStatusResponseDto> {
    return this.netcupAuthService.getAuthStatus();
  }

  @Post('device-flow/start')
  @Roles('admin')
  @ApiOperation({ summary: 'Iniciar flujo OAuth Device Flow con Netcup' })
  @ApiResponse({
    status: 200,
    description: 'Device Flow iniciado exitosamente',
    type: DeviceFlowStartResponseDto,
  })
  @ApiResponse({
    status: 503,
    description: 'No se pudo iniciar el flujo de autenticación',
  })
  async startDeviceFlow(): Promise<DeviceFlowStartResponseDto> {
    return this.netcupAuthService.startDeviceFlow();
  }

  @Post('device-flow/complete')
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verificar estado de autorización OAuth Device Flow con Netcup',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado de la autorización verificado',
    type: DeviceFlowCompleteResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Código de dispositivo inválido o expirado',
  })
  @ApiResponse({
    status: 503,
    description: 'Error al verificar el estado de autenticación',
  })
  async completeDeviceFlow(
    @Body() dto: DeviceFlowCompleteDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<{ status: string; message?: string }> {
    try {
      const result = await this.netcupAuthService.completeDeviceFlow(
        dto.deviceCode,
        user.email,
      );

      if (result.status === 'success') {
        await this.auditLogService.logNetcupAuthConnected(user.email, req.ip);
      }

      return result;
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error ? err.message : 'Error desconocido';
      await this.auditLogService.logNetcupAuthFailed(user.email, errorMessage);
      throw err;
    }
  }

  @Post('revoke')
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revocar conexión OAuth con Netcup' })
  @ApiResponse({
    status: 200,
    description: 'Conexión revocada exitosamente',
  })
  @ApiResponse({
    status: 503,
    description: 'Error al revocar la conexión',
  })
  async revokeToken(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<{ message: string }> {
    await this.netcupAuthService.revokeToken();

    await this.auditLogService.logNetcupAuthRevoked(user.email, req.ip);

    return { message: 'Conexión con Netcup revocada exitosamente' };
  }
}
