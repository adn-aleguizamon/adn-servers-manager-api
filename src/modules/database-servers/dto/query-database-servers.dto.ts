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

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 50;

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

  @ApiPropertyOptional({ example: 3306 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  port?: number;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @IsString()
  backupEnabled?: string;

  @ApiPropertyOptional({ example: 'name' })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ example: 'asc', enum: ['asc', 'desc'] })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}
