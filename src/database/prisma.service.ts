import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private pool: Pool;

  constructor() {
    // Extraer el schema de la URL si existe
    const url = new URL(process.env.DATABASE_URL);
    const schema = url.searchParams.get('schema') || 'public';
    
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Configurar el search_path para usar el schema correcto
      options: `-c search_path=${schema}`,
    });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }
}
