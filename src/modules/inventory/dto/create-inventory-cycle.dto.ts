import { IsDateString, IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInventoryCycleDto {
  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  inventoryDate: string;

  @ApiPropertyOptional({ example: 'manual', enum: ['scheduler', 'manual'] })
  @IsEnum(['scheduler', 'manual'])
  @IsOptional()
  triggeredBy?: string;

  @ApiPropertyOptional({ example: 'user@example.com' })
  @IsString()
  @IsOptional()
  triggeredByUser?: string;
}
