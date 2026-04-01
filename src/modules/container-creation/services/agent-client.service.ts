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
        `Failed to create container: ${error.response?.data?.message || error.message}`,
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
        `Failed to list containers: ${error.response?.data?.message || error.message}`,
      );
    }
  }

  async getContainerConfig(
    server: { ipAddress: string; agentPort: number; agentApiKey: string },
    slug: string,
  ): Promise<any> {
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
        `Failed to get container config: ${error.response?.data?.message || error.message}`,
      );
    }
  }

  async pingContainer(
    server: { ipAddress: string; agentPort: number; agentApiKey: string },
    slug: string,
  ): Promise<any> {
    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/${slug}/ping`;

    try {
      const response = await axios.post(
        url,
        {},
        {
          headers: {
            Authorization: `Bearer ${server.agentApiKey}`,
          },
          timeout: 10000,
        },
      );

      return response.data;
    } catch (error: any) {
      // Manejar errores de conexión (agente no disponible)
      if (
        error.code === 'ECONNREFUSED' ||
        error.code === 'ETIMEDOUT' ||
        error.code === 'ENOTFOUND'
      ) {
        return {
          success: false,
          error: 'Agent not available',
          message:
            'Cannot connect to the container agent. The agent may be offline.',
          slug,
          agentStatus: 'offline',
        };
      }

      if (error.response?.status === 404) {
        // Verificar si es un error del endpoint o del contenedor
        const errorData = error.response?.data;

        // Si el agente responde con datos estructurados, es que el endpoint existe
        if (errorData && typeof errorData === 'object' && errorData.error) {
          // El endpoint existe, pero el contenedor no fue encontrado o está detenido
          return {
            success: false,
            error: errorData.error,
            message:
              errorData.error === 'Container not found'
                ? 'El contenedor no existe o está detenido'
                : errorData.message || 'Container error',
            slug,
            containerName: errorData.containerName,
          };
        }

        // Si es un 404 HTML, el endpoint no existe (agente legacy)
        return {
          success: false,
          error: 'Ping endpoint not available on agent',
          message:
            'The container agent needs to be updated to support ping functionality',
          slug,
          agentVersion: 'legacy',
        };
      }

      throw new BadRequestException(
        `Failed to ping container: ${error.response?.data?.message || error.message}`,
      );
    }
  }

  async healthCheckContainer(
    server: { ipAddress: string; agentPort: number; agentApiKey: string },
    slug: string,
  ): Promise<any> {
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
        `Failed to health check container: ${error.response?.data?.message || error.message}`,
      );
    }
  }

  async updateContainer(
    server: { ipAddress: string; agentPort: number; agentApiKey: string },
    slug: string,
    payload: { memoryLimit: string; mycnfContent: string },
  ): Promise<any> {
    if (!server.agentPort || !server.agentApiKey) {
      throw new BadRequestException('Server does not have agent configuration');
    }

    const url = `http://${server.ipAddress}:${server.agentPort}/api/containers/${slug}/update`;

    try {
      const response = await axios.post(url, payload, {
        headers: {
          Authorization: `Bearer ${server.agentApiKey}`,
        },
        timeout: 60000, // 60 segundos para permitir el rollback
      });

      return response.data;
    } catch (error: any) {
      throw new BadRequestException(
        `Failed to update container: ${error.response?.data?.message || error.message}`,
      );
    }
  }
}
