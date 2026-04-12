import { IsString, IsEnum, IsOptional, IsNotEmpty } from 'class-validator';

export class CreateAlertDto {
  @IsEnum([
    'backup_missing',
    'backup_failed',
    'health_critical',
    'health_warning',
    'connection_failed',
    'disk_space_low',
  ])
  type: string;

  @IsEnum(['low', 'medium', 'high', 'critical'])
  severity: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsString()
  @IsOptional()
  databaseId?: string;

  @IsString()
  @IsOptional()
  serverId?: string;

  @IsString()
  @IsOptional()
  cycleId?: string;

  @IsOptional()
  metadata?: any;
}
