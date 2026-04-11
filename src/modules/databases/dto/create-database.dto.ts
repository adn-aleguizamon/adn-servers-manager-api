import {
  IsString,
  IsBoolean,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  IsInt,
  IsArray,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDatabaseDto {
  @ApiProperty({ example: 'uuid-of-server' })
  @IsString()
  @IsNotEmpty()
  serverId: string;

  @ApiProperty({ example: 'app_production' })
  @IsString()
  @IsNotEmpty()
  databaseName: string;

  @ApiPropertyOptional({ example: 'client_name' })
  @IsString()
  @IsOptional()
  owner?: string;

  @ApiPropertyOptional({
    example: 'Production database for main application',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: 'utf8mb4' })
  @IsString()
  @IsOptional()
  charset?: string;

  @ApiPropertyOptional({ example: 'utf8mb4_unicode_ci' })
  @IsString()
  @IsOptional()
  collation?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  monitoringEnabled?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  backupEnabled?: boolean;

  @ApiPropertyOptional({ example: 'daily' })
  @IsString()
  @IsOptional()
  backupSchedule?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsInt()
  @Min(1)
  @IsOptional()
  backupRetentionDays?: number;

  @ApiPropertyOptional({
    example: 'high',
    enum: ['low', 'normal', 'high', 'critical'],
  })
  @IsEnum(['low', 'normal', 'high', 'critical'])
  @IsOptional()
  priority?: string;

  @ApiPropertyOptional({ example: ['production', 'ecommerce'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  metadata?: any;
}
