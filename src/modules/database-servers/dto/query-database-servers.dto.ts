import { IsOptional, IsString, IsInt, Min, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryDatabaseServersDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @ApiPropertyOptional({ example: 'mariadb' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    example: 'mariadb',
    enum: ['mariadb', 'mysql', 'postgresql'],
  })
  @IsOptional()
  @IsEnum(['mariadb', 'mysql', 'postgresql'])
  engine?: string;

  @ApiPropertyOptional({
    example: 'active',
    enum: ['active', 'inactive', 'maintenance'],
  })
  @IsOptional()
  @IsEnum(['active', 'inactive', 'maintenance'])
  status?: string;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsString()
  monitoringEnabled?: string;

  @ApiPropertyOptional({ example: 'container-uuid' })
  @IsOptional()
  @IsString()
  containerId?: string;
}
