import { IsString, IsInt, IsOptional, IsEnum, IsNotEmpty, IsDateString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateHealthLogDto {
  @ApiProperty({ example: 'database-uuid' })
  @IsString()
  @IsNotEmpty()
  databaseId: string;

  @ApiProperty({ example: 'server-uuid' })
  @IsString()
  @IsNotEmpty()
  serverId: string;

  @ApiProperty({ example: 'healthy', enum: ['healthy', 'warning', 'critical', 'failed'] })
  @IsEnum(['healthy', 'warning', 'critical', 'failed'])
  status: string;

  @ApiProperty({ example: '2024-01-15T02:30:00Z' })
  @IsDateString()
  checkedAt: string;

  @ApiPropertyOptional({ example: 45 })
  @IsInt()
  @Min(0)
  @IsOptional()
  duration?: number;

  @ApiPropertyOptional({ example: 45 })
  @IsInt()
  @Min(0)
  @IsOptional()
  tablesChecked?: number;

  @ApiPropertyOptional({ example: 43 })
  @IsInt()
  @Min(0)
  @IsOptional()
  tablesOk?: number;

  @ApiPropertyOptional({ example: 2 })
  @IsInt()
  @Min(0)
  @IsOptional()
  tablesWithWarnings?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  tablesWithErrors?: number;

  @ApiPropertyOptional({ example: 0 })
  @IsInt()
  @Min(0)
  @IsOptional()
  tablesRepaired?: number;

  @ApiPropertyOptional({
    example: [
      {
        table: 'users',
        status: 'warning',
        message: 'Table has overhead',
      },
    ],
  })
  @IsOptional()
  issues?: any;

  @ApiPropertyOptional({ example: 15 })
  @IsInt()
  @Min(0)
  @IsOptional()
  connectionTime?: number;

  @ApiPropertyOptional({ example: 30 })
  @IsInt()
  @Min(0)
  @IsOptional()
  queryTime?: number;

  @ApiPropertyOptional({ example: 'Connection timeout' })
  @IsString()
  @IsOptional()
  errorMessage?: string;

  @ApiPropertyOptional({ example: 'HEALTH_001' })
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
