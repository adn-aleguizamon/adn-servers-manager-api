import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private pool: Pool;
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    // Extraer el schema de la URL si existe
    const url = new URL(process.env.DATABASE_URL);
    const schema = url.searchParams.get('schema') || 'public';
    
    // Limpiar la URL para pg Pool (remover parámetros no estándar como 'schema')
    const cleanUrl = new URL(process.env.DATABASE_URL);
    cleanUrl.searchParams.delete('schema');
    const connectionString = cleanUrl.toString();
    
    const pool = new Pool({
      connectionString,
    });
    
    // Hook para establecer el search_path en cada conexión nueva del pool
    const logger = new Logger(PrismaService.name);
    pool.on('connect', async (client) => {
      try {
        await client.query(`SET search_path TO "${schema}", public`);
        logger.debug(`Search path establecido a "${schema}" en nueva conexión`);
      } catch (error) {
        logger.error(`Error estableciendo search_path: ${error.message}`);
      }
    });
    
    // Configurar el adaptador con el schema explícito
    const adapter = new PrismaPg(pool, {
      schema,
    });
    
    super({ adapter });
    this.pool = pool;
    this.logger.log(`Configurando Prisma para usar schema: ${schema}`);
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Prisma conectado exitosamente');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }
}
