import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class DeviceFlowCompleteDto {
  @ApiProperty({
    description: 'Código de dispositivo obtenido del endpoint start',
    example: 'device-code-uuid',
  })
  @IsString()
  @IsNotEmpty()
  deviceCode: string;
}
