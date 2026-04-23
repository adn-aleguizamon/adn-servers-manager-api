import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  IsEnum,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryBackupLogsDto {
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

  @ApiPropertyOptional({ example: 'database-uuid' })
  @IsOptional()
  @IsString()
  databaseId?: string;

  @ApiPropertyOptional({ example: 'server-uuid' })
  @IsOptional()
  @IsString()
  serverId?: string;

  @ApiPropertyOptional({ example: 'physical-server-uuid' })
  @IsOptional()
  @IsString()
  physicalServerId?: string;

  @ApiPropertyOptional({ example: 'mariadb-3314' })
  @IsOptional()
  @IsString()
  serverName?: string;

  @ApiPropertyOptional({
    example: 'success',
    enum: ['success', 'failed', 'partial'],
  })
  @IsOptional()
  @IsEnum(['success', 'failed', 'partial'])
  status?: string;

  @ApiPropertyOptional({
    example: 'full',
    enum: ['full', 'incremental', 'differential'],
  })
  @IsOptional()
  @IsEnum(['full', 'incremental', 'differential'])
  backupType?: string;

  @ApiPropertyOptional({ example: 'container', enum: ['container', 'central'] })
  @IsOptional()
  @IsEnum(['container', 'central'])
  source?: string;

  @ApiPropertyOptional({ example: '2024-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2024-01-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ example: 'startedAt', enum: ['startedAt', 'duration', 'backupSize', 'status'] })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ example: 'desc', enum: ['asc', 'desc'] })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}
