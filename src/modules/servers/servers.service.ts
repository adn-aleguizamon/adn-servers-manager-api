import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateServerDto } from './dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import axios from 'axios';

@Injectable()
export class ServersService {
  constructor(private prisma: PrismaService) {}

  async create(createServerDto: CreateServerDto) {
    return this.prisma.server.create({
      data: createServerDto,
    });
  }

  async findAll(type?: string) {
    const where = type ? { type } : {};
    return this.prisma.server.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const server = await this.prisma.server.findUnique({
      where: { id },
    });

    if (!server) {
      throw new NotFoundException(`Server with ID ${id} not found`);
    }

    return server;
  }

  async update(id: string, updateServerDto: UpdateServerDto) {
    await this.findOne(id); // Verificar que existe

    return this.prisma.server.update({
      where: { id },
      data: updateServerDto,
    });
  }

  async remove(id: string) {
    await this.findOne(id); // Verificar que existe

    return this.prisma.server.delete({
      where: { id },
    });
  }

  async ping(
    id: string,
  ): Promise<{ success: boolean; latency?: number; error?: string }> {
    const server = await this.findOne(id);

    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const startTime = Date.now();

    try {
      const url = `http://${server.ipAddress}:${server.agentPort}/api/ping`;

      await axios.get(url, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 5000,
      });

      const latency = Date.now() - startTime;

      // Actualizar lastPingAt
      await this.prisma.server.update({
        where: { id },
        data: { lastPingAt: new Date() },
      });

      return { success: true, latency };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Connection failed',
      };
    }
  }

  async syncContainers(id: string) {
    const server = await this.findOne(id);

    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    try {
      const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/list`;

      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 30000,
      });

      return response.data;
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to sync containers: ${error.message}`,
      );
    }
  }
}
