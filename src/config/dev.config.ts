import { registerAs } from '@nestjs/config';

export default registerAs('dev', () => ({
  enableDevMode: process.env.ENABLE_DEV_MODE || 'false',
  mockUserId: process.env.DEV_MOCK_USER_ID || 'dev-user-123',
  mockUserEmail: process.env.DEV_MOCK_USER_EMAIL || 'dev@localhost.com',
  mockUserName: process.env.DEV_MOCK_USER_NAME || 'Developer User',
  mockUserRole: process.env.DEV_MOCK_USER_ROLE || 'user',
  mockTenantId: process.env.DEV_MOCK_TENANT_ID || 'dev-tenant-123',
  mockTenantName: process.env.DEV_MOCK_TENANT_NAME || 'Development Tenant',
}));
