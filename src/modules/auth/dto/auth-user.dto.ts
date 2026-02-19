import { ApiProperty } from '@nestjs/swagger';
import { AuthenticatedUser } from '../../../common/types/authenticated-user.type';

export class AuthUserDto implements AuthenticatedUser {
  @ApiProperty({
    description: 'ID del usuario',
    example: 'uuid',
  })
  id: string;

  @ApiProperty({
    description: 'Email del usuario',
    example: 'usuario@adn.com',
  })
  email: string;

  @ApiProperty({
    description: 'Nombre completo del usuario',
    example: 'Juan Pérez',
  })
  name: string;

  @ApiProperty({
    description: 'Rol del usuario',
    example: 'admin',
    enum: ['superadmin', 'admin', 'operator', 'viewer'],
  })
  role: 'superadmin' | 'admin' | 'operator' | 'viewer';

  @ApiProperty({
    description: 'ID del tenant',
    example: 'uuid',
  })
  tenantId: string;

  @ApiProperty({
    description: 'Nombre del tenant',
    example: 'ADN Software',
  })
  tenantName: string;
}
