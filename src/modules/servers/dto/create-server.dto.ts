import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsBoolean,
  IsJSON,
  IsIP,
} from 'class-validator';

export class CreateServerDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  type: string; // 'linux', 'windows', 'docker', etc.

  @IsIP()
  @IsNotEmpty()
  ipAddress: string;

  @IsInt()
  @IsOptional()
  agentPort?: number;

  @IsString()
  @IsOptional()
  agentApiKey?: string;

  @IsInt()
  @IsOptional()
  sshPort?: number;

  @IsString()
  @IsOptional()
  sshUser?: string;

  @IsString()
  @IsOptional()
  dockerDataPath?: string;

  @IsString()
  @IsOptional()
  templatePath?: string;

  @IsOptional()
  metadata?: any;

  @IsString()
  @IsOptional()
  status?: string;

  @IsBoolean()
  @IsOptional()
  enabled?: boolean;

  @IsString()
  @IsNotEmpty()
  createdBy: string;
}
