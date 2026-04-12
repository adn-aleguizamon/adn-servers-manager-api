import {
  IsString,
  IsInt,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  IsDateString,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBackupLogDto {
  @ApiProperty({ example: 'database-uuid' })
  @IsString()
  @IsNotEmpty()
  databaseId: string;

  @ApiProperty({ example: 'server-uuid' })
  @IsString()
  @IsNotEmpty()
  serverId: string;

  @ApiProperty({
    example: 'full',
    enum: ['full', 'incremental', 'differential'],
  })
  @IsEnum(['full', 'incremental', 'differential'])
  backupType: string;

  @ApiProperty({ example: 'success', enum: ['success', 'failed', 'partial'] })
  @IsEnum(['success', 'failed', 'partial'])
  status: string;

  @ApiProperty({ example: '2024-01-15T02:00:00Z' })
  @IsDateString()
  startedAt: string;

  @ApiPropertyOptional({ example: '2024-01-15T02:05:30Z' })
  @IsDateString()
  @IsOptional()
  completedAt?: string;

  @ApiPropertyOptional({ example: 330 })
  @IsInt()
  @Min(0)
  @IsOptional()
  duration?: number;

  @ApiPropertyOptional({ example: 1073741824 })
  @IsInt()
  @Min(0)
  @IsOptional()
  backupSize?: number;

  @ApiPropertyOptional({
    example: '/backups/2024/01/15/app_production_20240115_020000.sql.gz',
  })
  @IsString()
  @IsOptional()
  backupPath?: string;

  @ApiPropertyOptional({ example: 0.85 })
  @IsOptional()
  compressionRatio?: number;

  @ApiPropertyOptional({ example: 'Backup completed successfully' })
  @IsString()
  @IsOptional()
  errorMessage?: string;

  @ApiPropertyOptional({ example: 'BACKUP_001' })
  @IsString()
  @IsOptional()
  errorCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  errorDetails?: any;

  @ApiProperty({ example: 'container', enum: ['container', 'central'] })
  @IsEnum(['container', 'central'])
  source: string;

  @ApiPropertyOptional({ example: 'container-uuid' })
  @IsString()
  @IsOptional()
  containerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  metadata?: any;
}
