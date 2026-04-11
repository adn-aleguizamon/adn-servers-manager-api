import {
  IsString,
  IsInt,
  IsBoolean,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDatabaseServerDto {
  @ApiProperty({ example: 'mariadb-prod-01' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'Production MariaDB Server' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: 'mariadb',
    enum: ['mariadb', 'mysql', 'postgresql'],
  })
  @IsEnum(['mariadb', 'mysql', 'postgresql'])
  engine: string;

  @ApiProperty({ example: '192.168.1.100' })
  @IsString()
  @IsNotEmpty()
  host: string;

  @ApiProperty({ example: 3306 })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiProperty({ example: 'root' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ example: 'secure_password' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  sslEnabled?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  sslCert?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  sslKey?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  sslCa?: string;

  @ApiPropertyOptional({ example: 'uuid-of-container' })
  @IsString()
  @IsOptional()
  containerId?: string;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  monitoringEnabled?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  backupEnabled?: boolean;

  @ApiPropertyOptional({
    example: 'passive',
    enum: ['active', 'passive'],
  })
  @IsEnum(['active', 'passive'])
  @IsOptional()
  monitoringMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  metadata?: any;
}
