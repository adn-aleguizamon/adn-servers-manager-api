import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsInt, IsOptional } from 'class-validator';

export class GetConfigDto {
  @ApiProperty({
    description: 'Hostname or IP address of the database server',
    example: '192.168.1.100',
  })
  @IsString()
  host: string;

  @ApiProperty({
    description: 'Port number of the database server',
    example: 3309,
  })
  @IsInt()
  port: number;

  @ApiProperty({
    description: 'Optional database name to get specific database ID',
    example: 'sistemasadn',
    required: false,
  })
  @IsOptional()
  @IsString()
  databaseName?: string;
}
