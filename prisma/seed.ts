import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import 'dotenv/config';

// Extraer el schema de la URL si existe
const url = new URL(process.env.DATABASE_URL);
const schema = url.searchParams.get('schema') || 'public';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Configurar el search_path para usar el schema correcto
  options: `-c search_path=${schema}`,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Seeding database...');

  // Crear configuración de snapshot de ejemplo
  const config1 = await prisma.snapshotConfig.upsert({
    where: { netcupServerId: 831117 },
    update: {},
    create: {
      netcupServerId: 831117,
      netcupServerName: 'NUBE11',
      schedule: '0 2 * * *',
      timezone: 'America/Caracas',
      diskName: 'vda',
      onlineSnapshot: false,
      shutdownBefore: true,
      startupAfter: true,
      retentionDays: 30,
      maxSnapshots: 10,
      enabled: true,
      description: 'Backup nocturno NUBE11',
      createdBy: 'admin@adn.com',
    },
  });

  const config2 = await prisma.snapshotConfig.upsert({
    where: { netcupServerId: 831118 },
    update: {},
    create: {
      netcupServerId: 831118,
      netcupServerName: 'NUBE12',
      schedule: '0 3 * * *',
      timezone: 'America/Caracas',
      diskName: 'vda',
      onlineSnapshot: false,
      shutdownBefore: true,
      startupAfter: true,
      retentionDays: 15,
      maxSnapshots: 5,
      enabled: true,
      description: 'Backup nocturno NUBE12',
      createdBy: 'admin@adn.com',
    },
  });

  console.log(`  ✅ Created snapshot configs: ${config1.id}, ${config2.id}`);

  // Crear ejecución de ejemplo (completada)
  const execution1 = await prisma.snapshotExecution.create({
    data: {
      configId: config1.id,
      netcupServerId: config1.netcupServerId,
      snapshotName: `auto-${config1.netcupServerId}-2026-02-11`,
      status: 'COMPLETED',
      progress: 100,
      serverWasShutdown: true,
      serverWasStarted: true,
      snapshotsCleaned: 2,
      snapshotSize: BigInt(10737418240),
      triggeredBy: 'scheduler',
      completedAt: new Date(),
    },
  });

  console.log(`  ✅ Created snapshot execution: ${execution1.id}`);

  // Crear logs de la ejecución
  const logEntries = [
    { level: 'info', message: 'Iniciando ejecución de snapshot automático' },
    { level: 'info', message: 'Validación pre-snapshot exitosa' },
    { level: 'info', message: 'Apagando servidor (shutdownBefore=true)' },
    { level: 'info', message: 'Servidor apagado exitosamente' },
    { level: 'info', message: 'Snapshot creado, esperando tarea de Netcup' },
    { level: 'info', message: 'Tarea de Netcup completada' },
    { level: 'info', message: 'Servidor encendido exitosamente' },
    { level: 'info', message: 'Limpieza: 2 snapshots antiguos eliminados' },
    { level: 'info', message: 'Ejecución completada exitosamente' },
  ];

  for (const entry of logEntries) {
    await prisma.snapshotLog.create({
      data: {
        executionId: execution1.id,
        level: entry.level,
        message: entry.message,
      },
    });
  }

  console.log(`  ✅ Created ${logEntries.length} snapshot logs`);

  // Crear log de auditoría de ejemplo
  await prisma.auditLog.create({
    data: {
      userEmail: 'admin@adn.com',
      userId: 'user-uuid-example',
      action: 'config.created',
      entityType: 'snapshot_config',
      entityId: config1.id,
      changes: {
        netcupServerId: config1.netcupServerId,
        schedule: config1.schedule,
      },
      ipAddress: '127.0.0.1',
      userAgent: 'Seed Script',
    },
  });

  console.log('  ✅ Created audit log entry');

  console.log('🌱 Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
