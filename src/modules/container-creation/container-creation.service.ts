import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

@Injectable()
export class ContainerCreationService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue('container-creation') private queue: Queue,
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

  async findAllContainers(serverId?: string) {
    const where = serverId ? { serverId } : {};
    return this.prisma.mariaDBContainer.findMany({
      where,
      include: {
        server: true,
        template: true,
        job: true,
      },
      orderBy: { createdAt: 'desc' },
    });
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
