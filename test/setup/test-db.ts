import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

export async function setupTestDatabase() {
  const url = new URL(process.env.DATABASE_URL);
  const schema = url.searchParams.get('schema') || 'public';

  const cleanUrl = new URL(process.env.DATABASE_URL);
  cleanUrl.searchParams.delete('schema');
  const connectionString = cleanUrl.toString();

  const pool = new Pool({ connectionString });

  pool.on('connect', async (client) => {
    await client.query(`SET search_path TO "${schema}", public`);
  });

  const adapter = new PrismaPg(pool, { schema });
  const prisma = new PrismaClient({ adapter }) as PrismaClient & { pool: Pool };
  (prisma as any).pool = pool;

  await prisma.$executeRaw`TRUNCATE TABLE alerts CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_details CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_cycles CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE health_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE backup_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE databases CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE database_servers CASCADE`;

  return prisma;
}

export async function cleanupTestDatabase(prisma: PrismaClient & { pool?: Pool }) {
  await prisma.$executeRaw`TRUNCATE TABLE alerts CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_details CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE inventory_cycles CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE health_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE backup_logs CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE databases CASCADE`;
  await prisma.$executeRaw`TRUNCATE TABLE database_servers CASCADE`;
  
  await prisma.$disconnect();
  if (prisma.pool) {
    await prisma.pool.end();
  }
}
