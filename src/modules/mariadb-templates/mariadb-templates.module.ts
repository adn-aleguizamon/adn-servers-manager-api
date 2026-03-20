import { Module } from '@nestjs/common';
import { MariadbTemplatesService } from './mariadb-templates.service';
import { MariadbTemplatesController } from './mariadb-templates.controller';
import { PrismaModule } from '../../database/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MariadbTemplatesController],
  providers: [MariadbTemplatesService],
  exports: [MariadbTemplatesService],
})
export class MariadbTemplatesModule {}
