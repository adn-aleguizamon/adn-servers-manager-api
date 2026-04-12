import { PrismaClient } from '@prisma/client';

export async function seedTestData(prisma: PrismaClient) {
  const server = await prisma.databaseServer.create({
    data: {
      name: 'Test Server',
      description: 'Test database server',
      engine: 'mariadb',
      host: 'localhost',
      port: 3306,
      username: 'test_user',
      password: 'encrypted_password',
      sslEnabled: false,
      monitoringEnabled: true,
      backupEnabled: true,
      monitoringMethod: 'passive',
      apiKey: 'test-api-key-123',
      status: 'active',
    },
  });

  const database = await prisma.database.create({
    data: {
      serverId: server.id,
      databaseName: 'test_database',
      description: 'Test database',
      monitoringEnabled: true,
      backupEnabled: true,
      status: 'active',
    },
  });

  return { server, database };
}
