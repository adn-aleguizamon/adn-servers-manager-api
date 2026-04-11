import { PartialType } from '@nestjs/swagger';
import { CreateDatabaseDto } from './create-database.dto';
import { IsEnum, IsOptional, IsInt } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateDatabaseDto extends PartialType(CreateDatabaseDto) {
  @ApiPropertyOptional({ example: 'active', enum: ['active', 'inactive'] })
  @IsEnum(['active', 'inactive'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({
    example: 'healthy',
    enum: ['healthy', 'warning', 'critical', 'unknown'],
  })
  @IsEnum(['healthy', 'warning', 'critical', 'unknown'])
  @IsOptional()
  healthStatus?: string;

  @ApiPropertyOptional({ example: 1073741824 })
  @IsInt()
  @IsOptional()
  sizeBytes?: number;

  @ApiPropertyOptional({ example: 45 })
  @IsInt()
  @IsOptional()
  tableCount?: number;
}
