import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsArray,
  ValidateNested,
  IsOptional,
  IsEmail,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ContainerItemDto } from './container-item.dto';

export class CreateBatchDto {
  @IsUUID()
  serverId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContainerItemDto)
  containers: ContainerItemDto[];

  @IsEmail()
  @IsOptional()
  notifyEmail?: string;

  @IsString()
  @IsNotEmpty()
  createdBy: string;
}
