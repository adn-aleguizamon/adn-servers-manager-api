import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { AgentClientService } from './services/agent-client.service';

@Injectable()
export class ContainerCreationService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue('container-creation') private queue: Queue,
    private agentClient: AgentClientService,
  ) {}

  async createBatch(createBatchDto: CreateBatchDto) {
    // Crear job en la base de datos
    const job = await this.prisma.containerCreationJob.create({
      data: {
        serverId: createBatchDto.serverId,
        totalContainers: createBatchDto.containers.length,
        notifyEmail: createBatchDto.notifyEmail,
        createdBy: createBatchDto.createdBy,
        status: 'pending',
      },
    });

    // Agregar a la cola de Bull
    await this.queue.add('create-batch', {
      jobId: job.id,
      serverId: createBatchDto.serverId,
      containers: createBatchDto.containers,
      notifyEmail: createBatchDto.notifyEmail,
    });

    return job;
  }

  async findAllJobs(serverId?: string) {
    const where = serverId ? { serverId } : {};
    return this.prisma.containerCreationJob.findMany({
      where,
      include: {
        server: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async findOneJob(id: string) {
    const job = await this.prisma.containerCreationJob.findUnique({
      where: { id },
      include: {
        server: true,
        containers: true,
        logs: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!job) {
      throw new NotFoundException(`Job with ID ${id} not found`);
    }

    return job;
  }

  async getJobLogs(id: string) {
    await this.findOneJob(id); // Verificar que existe

    return this.prisma.containerCreationLog.findMany({
      where: { jobId: id },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findAllContainers(
    serverId?: string,
    page: number = 1,
    limit: number = 10,
    sortBy: string = 'createdAt',
    sortOrder: 'asc' | 'desc' = 'desc',
  ) {
    const where = serverId ? { serverId } : {};
    const skip = (page - 1) * limit;

    const [containers, total] = await Promise.all([
      this.prisma.mariaDBContainer.findMany({
        where,
        include: {
          server: true,
          template: true,
          job: true,
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prisma.mariaDBContainer.count({ where }),
    ]);

    return {
      data: containers,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async pingContainer(id: string) {
    const container = await this.prisma.mariaDBContainer.findUnique({
      where: { id },
      include: { server: true },
    });

    if (!container) {
      throw new NotFoundException(`Container with ID ${id} not found`);
    }

    try {
      const result = await this.agentClient.pingContainer(
        container.server,
        container.slug,
      );
      
      // Actualizar estado del contenedor basado en el resultado del ping
      if (result.success) {
        // Contenedor respondió correctamente
        await this.prisma.mariaDBContainer.update({
          where: { id },
          data: { 
            status: result.status === 'running' ? 'running' : 'stopped',
            updatedAt: new Date(),
          },
        });
      } else if (result.error === 'Agent not available') {
        // Agente no disponible
        await this.prisma.mariaDBContainer.update({
          where: { id },
          data: { 
            status: 'unknown',
            updatedAt: new Date(),
          },
        });
      } else if (result.error === 'Container not found') {
        // Contenedor no encontrado o detenido
        await this.prisma.mariaDBContainer.update({
          where: { id },
          data: { 
            status: 'stopped',
            updatedAt: new Date(),
          },
        });
      }
      
      return result;
    } catch (error) {
      // Actualizar estado a unknown en caso de error
      await this.prisma.mariaDBContainer.update({
        where: { id },
        data: { 
          status: 'unknown',
          updatedAt: new Date(),
        },
      });
      throw new Error(`Failed to ping container: ${error.message}`);
    }
  }

  async healthCheckContainer(id: string) {
    const container = await this.prisma.mariaDBContainer.findUnique({
      where: { id },
      include: { server: true },
    });

    if (!container) {
      throw new NotFoundException(`Container with ID ${id} not found`);
    }

    try {
      const result = await this.agentClient.healthCheckContainer(
        container.server,
        container.slug,
      );
      
      // Actualizar estado de MariaDB basado en el resultado
      if (result.status === 'healthy' && result.connections !== 'N/A') {
        await this.prisma.mariaDBContainer.update({
          where: { id },
          data: { 
            mariadbStatus: 'healthy',
            updatedAt: new Date(),
          },
        });
      } else {
        await this.prisma.mariaDBContainer.update({
          where: { id },
          data: { 
            mariadbStatus: 'unhealthy',
            updatedAt: new Date(),
          },
        });
      }
      
      return { success: true, data: result };
    } catch (error) {
      // Actualizar estado a unknown en caso de error
      await this.prisma.mariaDBContainer.update({
        where: { id },
        data: { 
          mariadbStatus: 'unknown',
          updatedAt: new Date(),
        },
      });
      throw new Error(`Failed to health check container: ${error.message}`);
    }
  }

  async updateContainerConfig(id: string) {
    const container = await this.prisma.mariaDBContainer.findUnique({
      where: { id },
      include: { server: true, template: true },
    });

    if (!container) {
      throw new NotFoundException(`Container with ID ${id} not found`);
    }

    try {
      // Obtener configuración actual del agente
      const config = await this.agentClient.getContainerConfig(
        container.server,
        container.slug,
      );

      // Actualizar template en BD
      await this.prisma.mariaDBConfigTemplate.update({
        where: { id: container.templateId },
        data: {
          configContent: config.mycnfContent || config.configContent,
          innodbBufferPoolSize: config.innodbBufferPoolSize,
        },
      });

      return { success: true, message: 'Configuration updated successfully' };
    } catch (error) {
      throw new Error(`Failed to update container config: ${error.message}`);
    }
  }

  async deleteContainer(id: string) {
    const container = await this.prisma.mariaDBContainer.findUnique({
      where: { id },
      include: { template: true },
    });

    if (!container) {
      throw new NotFoundException(`Container with ID ${id} not found`);
    }

    // Eliminar el contenedor de la base de datos
    await this.prisma.mariaDBContainer.delete({
      where: { id },
    });

    return { 
      success: true, 
      message: `Container ${container.clientName} deleted from database successfully` 
    };
  }

  async cancelJob(id: string) {
    const job = await this.findOneJob(id);

    if (job.status === 'completed' || job.status === 'failed') {
      throw new NotFoundException('Cannot cancel a completed or failed job');
    }

    // Actualizar estado
    return this.prisma.containerCreationJob.update({
      where: { id },
      data: {
        status: 'cancelled',
        completedAt: new Date(),
      },
    });
  }
}
