import { IsString, IsNotEmpty, IsInt, IsUUID } from 'class-validator';

export class ContainerItemDto {
  @IsString()
  @IsNotEmpty()
  clientName: string;

  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsInt()
  port: number;

  @IsUUID()
  templateId: string;

  @IsString()
  @IsNotEmpty()
  innodbBufferPoolSize: string;

  @IsString()
  @IsNotEmpty()
  memoryLimit: string;

  @IsString()
  @IsNotEmpty()
  mysqlRootPassword: string;
}
