import { ApiProperty } from '@nestjs/swagger';

export class DeviceFlowCompleteResponseDto {
  @ApiProperty({
    description: 'Estado de la verificación',
    enum: ['success', 'pending', 'slow_down'],
    example: 'success',
  })
  status: 'success' | 'pending' | 'slow_down';

  @ApiProperty({
    description: 'Mensaje descriptivo',
    required: false,
    example: 'Autenticación completada exitosamente',
  })
  message?: string;
}
