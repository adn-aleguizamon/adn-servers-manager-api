import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, IsOptional } from 'class-validator';

export class RegisterServerDto {
  @ApiProperty({
    description: 'Hostname or IP address of the database server',
    example: '159.195.57.30',
  })
  @IsString()
  host: string;

  @ApiProperty({
    description: 'Port number of the database server',
    example: 3311,
  })
  @IsInt()
  port: number;

  @ApiProperty({
    description: 'Root password for MariaDB',
    example: 'mySecurePassword123',
  })
  @IsString()
  rootPassword: string;

  @ApiProperty({
    description: 'Container name (optional)',
    example: 'mariadb-3311-cliente1',
    required: false,
  })
  @IsOptional()
  @IsString()
  containerName?: string;

  @ApiProperty({
    description: 'MariaDB version (optional)',
    example: '10.11.6',
    required: false,
  })
  @IsOptional()
  @IsString()
  mariadbVersion?: string;
}
