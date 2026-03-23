import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import axios from 'axios';

export interface CreateContainerPayload {
  clientName: string;
  slug: string;
  port: number;
  mycnfContent: string;
  innodbBufferPoolSize: string;
  memoryLimit: string;
  mysqlRootPassword: string;
  mysqlDatabase?: string;
  mysqlUser?: string;
  mysqlPassword?: string;
}

export interface ContainerInfo {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
  ports: number[];
  created: string;
  labels: Record<string, string>;
  mounts: any[];
}

@Injectable()
export class AgentClientService {
  constructor(private prisma: PrismaService) {}

  async createContainer(serverId: string, payload: CreateContainerPayload) {
    const server = await this.prisma.server.findUnique({
      where: { id: serverId },
    });

    if (!server) {
      throw new BadRequestException('Server not found');
    }

    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/create`;
    
    try {
      const response = await axios.post(url, payload, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 300000, // 5 minutos
      });

      return response.data;
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to create container: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async listContainers(serverId: string): Promise<ContainerInfo[]> {
    const server = await this.prisma.server.findUnique({
      where: { id: serverId },
    });

    if (!server) {
      throw new BadRequestException('Server not found');
    }

    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/list`;

    try {
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 30000,
      });

      return response.data.containers || [];
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to list containers: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async getContainerConfig(server: any, slug: string): Promise<any> {
    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/${slug}/config`;

    try {
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 10000,
      });

      return response.data;
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to get container config: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async pingContainer(server: any, slug: string): Promise<any> {
    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/${slug}/ping`;

    try {
      const response = await axios.post(url, {}, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 10000,
      });

      return response.data;
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to ping container: ${error.response?.data?.message || error.message}`
      );
    }
  }

  async healthCheckContainer(server: any, slug: string): Promise<any> {
    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/${slug}/health`;

    try {
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 10000,
      });

      return response.data;
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to health check container: ${error.response?.data?.message || error.message}`
      );
    }
  }
}
