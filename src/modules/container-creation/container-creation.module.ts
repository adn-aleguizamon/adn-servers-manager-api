import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ContainerCreationService } from './container-creation.service';
import { ContainerCreationController } from './container-creation.controller';
import { ContainerCreationProcessor } from './container-creation.processor';
import { AgentClientService } from './services/agent-client.service';
import { MemoryCalculatorService } from './services/memory-calculator.service';
import { ContainerSyncService } from './services/container-sync.service';
import { EmailNotificationService } from './services/email-notification.service';
import { PrismaModule } from '../../database/prisma.module';
import { MariadbTemplatesModule } from '../mariadb-templates/mariadb-templates.module';

@Module({
  imports: [
    PrismaModule,
    MariadbTemplatesModule,
    BullModule.registerQueue({
      name: 'container-creation',
    }),
  ],
  controllers: [ContainerCreationController],
  providers: [
    ContainerCreationService,
    ContainerCreationProcessor,
    AgentClientService,
    MemoryCalculatorService,
    ContainerSyncService,
    EmailNotificationService,
  ],
  exports: [ContainerCreationService, ContainerSyncService],
})
export class ContainerCreationModule {}
