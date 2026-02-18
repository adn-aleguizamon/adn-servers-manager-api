import { ApiProperty } from '@nestjs/swagger';

export class DeviceFlowStartResponseDto {
  @ApiProperty({
    description: 'Código que el usuario debe ingresar en Netcup',
    example: 'ABCD-1234',
  })
  userCode: string;

  @ApiProperty({
    description: 'URL donde el usuario debe ingresar el código',
    example: 'https://www.servercontrolpanel.de/oauth/device',
  })
  verificationUri: string;

  @ApiProperty({
    description: 'Tiempo de expiración del código en segundos',
    example: 600,
  })
  expiresIn: number;

  @ApiProperty({
    description: 'Código de dispositivo (interno, no mostrar al usuario)',
    example: 'device-code-uuid',
  })
  deviceCode: string;

  @ApiProperty({
    description: 'Intervalo de polling recomendado en segundos',
    example: 5,
  })
  interval: number;
}
