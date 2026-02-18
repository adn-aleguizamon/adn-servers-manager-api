import { ApiProperty } from '@nestjs/swagger';

export class AuthStatusResponseDto {
  @ApiProperty({
    description: 'Indica si hay una conexión OAuth activa con Netcup',
    example: true,
  })
  authenticated: boolean;

  @ApiProperty({
    description: 'Fecha de expiración del token (si está autenticado)',
    example: '2026-03-11T10:00:00.000Z',
    required: false,
  })
  expiresAt?: Date;
}
