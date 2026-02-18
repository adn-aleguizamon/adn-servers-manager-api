import { AuthenticatedUser } from '../../../common/types/authenticated-user.type';

export class AuthUserDto implements AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: 'superadmin' | 'admin' | 'operator' | 'viewer';
  tenantId: string;
  tenantName: string;
}
