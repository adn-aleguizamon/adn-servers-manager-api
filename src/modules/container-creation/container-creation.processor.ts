import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { PrismaService } from '../../database/prisma.service';
import { AgentClientService } from './services/agent-client.service';
import { EmailNotificationService } from './services/email-notification.service';
import { MariadbTemplatesService } from '../mariadb-templates/mariadb-templates.service';

interface CreateBatchJobData {
  jobId: string;
  serverId: string;
  containers: any[];
  notifyEmail?: string;
}

@Processor('container-creation')
export class ContainerCreationProcessor {
  private readonly logger = new Logger(ContainerCreationProcessor.name);

  constructor(
    private prisma: PrismaService,
    private agentClient: AgentClientService,
    private emailService: EmailNotificationService,
    private templatesService: MariadbTemplatesService,
  ) {}

  @Process('create-batch')
  async processBatch(job: Job<CreateBatchJobData>) {
    const { jobId, serverId, containers, notifyEmail } = job.data;
    const startTime = Date.now();

    this.logger.log(
      `Processing batch job ${jobId} with ${containers.length} containers`,
    );

    // Actualizar job a "processing"
    await this.prisma.containerCreationJob.update({
      where: { id: jobId },
      data: {
        status: 'processing',
        startedAt: new Date(),
      },
    });

    await this.addLog(
      jobId,
      'info',
      `Starting batch creation of ${containers.length} containers`,
    );

    let createdCount = 0;
    let failedCount = 0;
    const skippedCount = 0;

    // Procesar cada contenedor
    for (let i = 0; i < containers.length; i++) {
      const container = containers[i];
      const progress = Math.round(((i + 1) / containers.length) * 100);

      try {
        await this.addLog(
          jobId,
          'info',
          `Creating container ${i + 1}/${containers.length}: ${container.clientName}`,
        );

        // Obtener plantilla
        const template = await this.templatesService.findOne(
          container.templateId,
        );

        // Crear contenedor via agente
        const result = await this.agentClient.createContainer(serverId, {
          clientName: container.clientName,
          slug: container.slug,
          port: container.port,
          mycnfContent: template.configContent,
          innodbBufferPoolSize: container.innodbBufferPoolSize,
          memoryLimit: container.memoryLimit,
          mysqlRootPassword: container.mysqlRootPassword,
        });

        // Guardar en BD
        await this.prisma.mariaDBContainer.create({
          data: {
            serverId,
            jobId,
            templateId: container.templateId,
            clientName: container.clientName,
            slug: container.slug,
            port: container.port,
            containerName: result.container.containerName,
            volumeName: result.container.volumeName,
            networkName: result.container.networkName,
            innodbBufferPoolSize: container.innodbBufferPoolSize,
            memoryLimit: container.memoryLimit,
            mysqlRootPassword: container.mysqlRootPassword,
            status: result.container.status,
          },
        });

        createdCount++;
        await this.addLog(
          jobId,
          'info',
          `✓ Container ${container.clientName} created successfully`,
        );
      } catch (error: any) {
        failedCount++;
        await this.addLog(
          jobId,
          'error',
          `✗ Failed to create ${container.clientName}: ${error.message}`,
        );
        this.logger.error(
          `Error creating container ${container.clientName}:`,
          error,
        );
      }

      // Actualizar progreso
      await this.prisma.containerCreationJob.update({
        where: { id: jobId },
        data: {
          progress,
          createdCount,
          failedCount,
          skippedCount,
        },
      });
    }

    // Finalizar job
    const duration = Date.now() - startTime;
    const finalStatus = failedCount > 0 ? 'completed_with_errors' : 'completed';

    await this.prisma.containerCreationJob.update({
      where: { id: jobId },
      data: {
        status: finalStatus,
        completedAt: new Date(),
        createdCount,
        failedCount,
        skippedCount,
      },
    });

    await this.addLog(
      jobId,
      'info',
      `Job completed: ${createdCount} created, ${failedCount} failed, ${skippedCount} skipped in ${duration}ms`,
    );

    // Enviar email si se configuró
    if (notifyEmail) {
      const server = await this.prisma.server.findUnique({
        where: { id: serverId },
      });

      const emailSent = await this.emailService.sendJobCompletionEmail(
        notifyEmail,
        {
          jobId,
          serverName: server?.name || 'Unknown',
          totalContainers: containers.length,
          createdCount,
          failedCount,
          skippedCount,
          duration,
        },
      );

      await this.prisma.containerCreationJob.update({
        where: { id: jobId },
        data: { emailSent },
      });
    }

    this.logger.log(`Batch job ${jobId} completed`);
  }

  private async addLog(
    jobId: string,
    level: string,
    message: string,
    metadata?: any,
  ) {
    await this.prisma.containerCreationLog.create({
      data: {
        jobId,
        level,
        message,
        metadata: metadata || {},
      },
    });
  }
}
