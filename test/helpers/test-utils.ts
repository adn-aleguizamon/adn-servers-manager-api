import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/database/prisma.service';
import * as jwt from 'jsonwebtoken';

export interface TestUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'operator' | 'viewer';
  tenantId: string;
}

export const TEST_USERS = {
  admin: {
    id: 'test-admin-id',
    email: 'admin@test.com',
    firstName: 'Admin',
    lastName: 'Test',
    role: 'admin' as const,
    tenantId: 'test-tenant-id',
  },
  operator: {
    id: 'test-operator-id',
    email: 'operator@test.com',
    firstName: 'Operator',
    lastName: 'Test',
    role: 'operator' as const,
    tenantId: 'test-tenant-id',
  },
  viewer: {
    id: 'test-viewer-id',
    email: 'viewer@test.com',
    firstName: 'Viewer',
    lastName: 'Test',
    role: 'viewer' as const,
    tenantId: 'test-tenant-id',
  },
};

export function generateTestJWT(user: TestUser): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      tenantId: user.tenantId,
    },
    process.env.SSO_JWT_SECRET || 'test-jwt-secret-for-e2e-tests-only',
    { expiresIn: '1h' },
  );
}

export async function cleanDatabase(app: INestApplication): Promise<void> {
  const prisma = app.get(PrismaService);

  // Eliminar en orden para respetar foreign keys
  await prisma.snapshotLog.deleteMany();
  await prisma.snapshotExecution.deleteMany();
  await prisma.snapshotConfig.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.netcupOAuthToken.deleteMany();
}

export async function seedTestData(app: INestApplication) {
  const prisma = app.get(PrismaService);

  // Seed de token OAuth de Netcup para tests
  await prisma.netcupOAuthToken.create({
    data: {
      accessToken: 'test-netcup-access-token',
      refreshToken: 'test-netcup-refresh-token',
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 3600000),
      scope: 'read write',
      isActive: true,
      createdBy: 'test@test.com',
    },
  });
}

export const MOCK_NETCUP_SERVER = {
  id: 831117,
  name: 'v2202601320445429944',
  nickname: 'NUBE11',
  hostname: 'v2202601320445429944.hotsrv.de',
  state: 'running',
  vcpus: 2,
  ram: 4096,
  disk: 80,
  ipv4: '192.168.1.100',
  ipv6: '2001:db8::1',
};

export const MOCK_NETCUP_SNAPSHOT = {
  id: 'snapshot-123',
  name: 'auto-831117-2026-02-19',
  size: 10737418240,
  createdAt: new Date().toISOString(),
  state: 'available',
};
