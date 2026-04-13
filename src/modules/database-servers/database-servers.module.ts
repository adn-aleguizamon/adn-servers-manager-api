import { Module } from '@nestjs/common';
import { DatabaseServersService } from './database-servers.service';
import { DatabaseServersController } from './database-servers.controller';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { CryptoModule } from '../../common/crypto/crypto.module';

@Module({
  imports: [PrismaModule, AuthModule, CryptoModule],
  controllers: [DatabaseServersController],
  providers: [DatabaseServersService],
  exports: [DatabaseServersService],
})
export class DatabaseServersModule {}
