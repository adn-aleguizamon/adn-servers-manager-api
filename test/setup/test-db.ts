import { PrismaClient } from '@prisma/client';

export async function setupTestDatabase() {
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL,
      },
    },
  });

  await prisma.$executeRaw`TRUNCATE TABLE alerts CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_details CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_cycles CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE health_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE backup_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE databases CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE database_servers CASCADE`;

  return prisma;
}

export async function cleanupTestDatabase(prisma: PrismaClient) {
  await prisma.$executeRaw`TRUNCATE TABLE alerts CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_details CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_cycles CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE health_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE backup_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE databases CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE database_servers CASCADE`;
  
  await prisma.$disconnect();
}
