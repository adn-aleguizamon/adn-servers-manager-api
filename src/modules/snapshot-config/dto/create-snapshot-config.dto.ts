import {
  IsInt,
  IsString,
  IsOptional,
  IsBoolean,
  Matches,
  Min,
  Max,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSnapshotConfigDto {
  @ApiProperty({
    description: 'ID del servidor Netcup',
    example: 831117,
  })
  @IsInt()
  netcupServerId: number;

  @ApiProperty({
    description: 'Expresión cron para programar la ejecución automática',
    example: '0 2 * * *',
  })
  @IsString()
  @Matches(
    /^(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)$/,
    {
      message: 'schedule debe ser una expresión cron válida',
    },
  )
  schedule: string;

  @ApiPropertyOptional({
    description: 'Zona horaria para la ejecución del cron',
    example: 'America/Caracas',
    default: 'America/Caracas',
  })
  @IsOptional()
  @IsString()
  timezone?: string = 'America/Caracas';

  @ApiPropertyOptional({
    description:
      'Nombre del disco a respaldar (no requerido para snapshots online)',
    example: 'vda',
    default: 'vda',
  })
  @IsOptional()
  @IsString()
  @ValidateIf((o) => !o.onlineSnapshot)
  diskName?: string = 'vda';

  @ApiPropertyOptional({
    description: 'Crear snapshot con el servidor encendido',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  onlineSnapshot?: boolean = false;

  @ApiPropertyOptional({
    description: 'Apagar el servidor antes de crear el snapshot',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  shutdownBefore?: boolean = true;

  @ApiPropertyOptional({
    description: 'Encender el servidor después de crear el snapshot',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  startupAfter?: boolean = true;

  @ApiPropertyOptional({
    description: 'Días de retención de snapshots antiguos',
    example: 30,
    minimum: 1,
    maximum: 365,
    default: 30,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  retentionDays?: number = 30;

  @ApiPropertyOptional({
    description: 'Número máximo de snapshots a mantener',
    example: 10,
    minimum: 1,
    maximum: 50,
    default: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxSnapshots?: number = 10;

  @ApiPropertyOptional({
    description: 'Descripción de la configuración',
    example: 'Backup nocturno NUBE11',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
