import {
  IsOptional,
  IsUUID,
  IsInt,
  IsString,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ExecutionQueryDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  configId?: string;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  netcupServerId?: number;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
