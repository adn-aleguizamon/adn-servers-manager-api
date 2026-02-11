import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    // Prisma client connection will be initialized here
    // when @prisma/client is installed in a future issue
  }

  async onModuleDestroy() {
    // Prisma client disconnection will be handled here
  }
}
