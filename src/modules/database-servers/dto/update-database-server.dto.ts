import { PartialType } from '@nestjs/swagger';
import { CreateDatabaseServerDto } from './create-database-server.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateDatabaseServerDto extends PartialType(
  CreateDatabaseServerDto,
) {
  @ApiPropertyOptional({
    example: 'active',
    enum: ['active', 'inactive', 'maintenance'],
  })
  @IsEnum(['active', 'inactive', 'maintenance'])
  @IsOptional()
  status?: string;
}
