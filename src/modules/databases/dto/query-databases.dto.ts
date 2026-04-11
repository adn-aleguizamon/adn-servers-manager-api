import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryDatabasesDto {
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

  @ApiPropertyOptional({ example: 'app_production' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ example: 'server-uuid' })
  @IsOptional()
  @IsString()
  serverId?: string;

  @ApiPropertyOptional({ example: 'active', enum: ['active', 'inactive'] })
  @IsOptional()
  @IsEnum(['active', 'inactive'])
  status?: string;

  @ApiPropertyOptional({
    example: 'healthy',
    enum: ['healthy', 'warning', 'critical', 'unknown'],
  })
  @IsOptional()
  @IsEnum(['healthy', 'warning', 'critical', 'unknown'])
  healthStatus?: string;

  @ApiPropertyOptional({
    example: 'high',
    enum: ['low', 'normal', 'high', 'critical'],
  })
  @IsOptional()
  @IsEnum(['low', 'normal', 'high', 'critical'])
  priority?: string;

  @ApiPropertyOptional({ example: 'production' })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  monitoringEnabled?: boolean;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  backupEnabled?: boolean;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  includeDeleted?: boolean;

  @ApiPropertyOptional({ example: 'true' })
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  onlyCritical?: boolean;
}
