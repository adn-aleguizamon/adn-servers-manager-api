import { IsOptional, IsString, IsEmail, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class AuditLogQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filtrar por acción realizada',
    example: 'config.created',
  })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por tipo de entidad',
    example: 'snapshot_config',
  })
  @IsOptional()
  @IsString()
  entityType?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por email del usuario',
    example: 'usuario@adn.com',
  })
  @IsOptional()
  @IsEmail()
  userEmail?: string;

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
}
