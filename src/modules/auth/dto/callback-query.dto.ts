import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CallbackQueryDto {
  @ApiProperty({
    description: 'Código de autorización del SSO',
    example: 'auth-code-123',
  })
  @IsNotEmpty()
  @IsString()
  code: string;

  @ApiProperty({
    description: 'Estado para protección CSRF',
    example: 'state-123',
  })
  @IsNotEmpty()
  @IsString()
  state: string;
}
