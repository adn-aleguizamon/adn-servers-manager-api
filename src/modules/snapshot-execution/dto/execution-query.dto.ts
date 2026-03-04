import {
  IsOptional,
  IsUUID,
  IsInt,
  IsString,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ExecutionQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filtrar por ID de configuración',
    example: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  configId?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por ID de servidor Netcup',
    example: 831117,
  })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  netcupServerId?: number;

  @ApiPropertyOptional({
    description: 'Filtrar por estado de ejecución',
    example: 'COMPLETED',
    enum: [
      'PENDING',
      'STARTED',
      'VALIDATING',
      'SHUTTING_DOWN',
      'CREATING_SNAPSHOT',
      'WAITING_TASK',
      'STARTING_UP',
      'CLEANING_UP',
      'COMPLETED',
      'FAILED',
      'CANCELLED',
    ],
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    description: 'Fecha de inicio del rango de búsqueda (ISO 8601)',
    example: '2026-02-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    description: 'Fecha de fin del rango de búsqueda (ISO 8601)',
    example: '2026-02-28T23:59:59.999Z',
  })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({
    description: 'Campo por el cual ordenar los resultados',
    example: 'startedAt',
    enum: [
      'startedAt',
      'completedAt',
      'status',
      'progress',
      'snapshotName',
      'netcupServerId',
    ],
  })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({
    description: 'Orden de los resultados',
    example: 'desc',
    enum: ['asc', 'desc'],
  })
  @IsOptional()
  @IsString()
  sortOrder?: 'asc' | 'desc';
}
