import {
  IsInt,
  IsString,
  IsOptional,
  IsBoolean,
  Matches,
  Min,
  Max,
} from 'class-validator';

export class CreateSnapshotConfigDto {
  @IsInt()
  netcupServerId: number;

  @IsString()
  @Matches(
    /^(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)\s+(\*|[0-9,\-/]+)$/,
    {
      message: 'schedule debe ser una expresión cron válida',
    },
  )
  schedule: string;

  @IsOptional()
  @IsString()
  timezone?: string = 'America/Caracas';

  @IsOptional()
  @IsString()
  diskName?: string = 'vda';

  @IsOptional()
  @IsBoolean()
  onlineSnapshot?: boolean = false;

  @IsOptional()
  @IsBoolean()
  shutdownBefore?: boolean = true;

  @IsOptional()
  @IsBoolean()
  startupAfter?: boolean = true;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  retentionDays?: number = 30;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxSnapshots?: number = 10;

  @IsOptional()
  @IsString()
  description?: string;
}
