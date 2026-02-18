export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: 'superadmin' | 'admin' | 'operator' | 'viewer';
  tenantId: string;
  tenantName: string;
}
