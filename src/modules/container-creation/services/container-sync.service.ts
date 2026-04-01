import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { AgentClientService } from './agent-client.service';
import { MariadbTemplatesService } from '../../mariadb-templates/mariadb-templates.service';

export interface SyncResult {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

@Injectable()
export class ContainerSyncService {
  private readonly logger = new Logger(ContainerSyncService.name);

  constructor(
    private prisma: PrismaService,
    private agentClient: AgentClientService,
    private templatesService: MariadbTemplatesService,
  ) {}

  async syncContainersFromServer(serverId: string): Promise<SyncResult> {
    const result: SyncResult = {
      total: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };

    try {
      // Obtener lista de contenedores desde el agente
      const remoteContainers = await this.agentClient.listContainers(serverId);

      // Filtrar solo contenedores MariaDB
      const mariadbContainers = remoteContainers.filter(
        (c) => c.image?.includes('mariadb') || c.name?.startsWith('mariadb-'),
      );

      result.total = mariadbContainers.length;

      // Procesar cada contenedor
      for (const container of mariadbContainers) {
        try {
          await this.processContainer(serverId, container, result);
        } catch (error: any) {
          this.logger.error(
            `Error processing container ${container.name}:`,
            error,
          );
          result.errors.push(`${container.name}: ${error.message}`);
          result.skipped++;
        }
      }

      return result;
    } catch (error: any) {
      this.logger.error('Error syncing containers:', error);
      throw error;
    }
  }

  private async processContainer(
    serverId: string,
    container: any,
    result: SyncResult,
  ) {
    // Extraer información del contenedor
    const slug = this.extractSlugFromName(container.name);
    const port = this.extractPort(container);

    if (!slug || !port) {
      throw new Error('Could not extract slug or port from container');
    }

    // Obtener servidor para pasar al agentClient
    const server = await this.prisma.server.findUnique({
      where: { id: serverId },
    });

    if (!server) {
      throw new Error('Server not found');
    }

    // Obtener configuración my.cnf del contenedor
    let mycnfContent = '';
    let innodbMemory = '2G';
    let containerMemory = '2.6g';

    try {
      const config = await this.agentClient.getContainerConfig(server, slug);
      mycnfContent = config.mycnfContent || '';
      innodbMemory = config.innodbBufferPoolSize || '2G';
      containerMemory = config.memoryLimit || '2.6g';
    } catch (error) {
      this.logger.warn(`Could not get config for ${slug}, using defaults`);
    }

    // Obtener estado de MariaDB mediante health check
    let mariadbStatus = 'unknown';
    const containerState = this.mapContainerState(container.state);

    if (containerState === 'running') {
      try {
        const health = await this.agentClient.healthCheckContainer(
          server,
          slug,
        );
        if (health.status === 'healthy' && health.connections !== 'N/A') {
          mariadbStatus = 'healthy';
        } else {
          mariadbStatus = 'unhealthy';
        }
      } catch (error) {
        this.logger.warn(
          `Could not get health for ${slug}, setting as unknown`,
        );
        mariadbStatus = 'unknown';
      }
    }

    // Buscar o crear plantilla
    const templateId = await this.getOrCreateTemplate(
      mycnfContent,
      innodbMemory,
      container.name,
    );

    // Extraer nombre del cliente del slug
    const clientName = this.extractClientNameFromSlug(slug);

    // Buscar si ya existe en BD
    const existing = await this.prisma.mariaDBContainer.findUnique({
      where: {
        serverId_slug: { serverId, slug },
      },
    });

    if (existing) {
      // Actualizar si hay cambios
      await this.prisma.mariaDBContainer.update({
        where: { id: existing.id },
        data: {
          port,
          templateId,
          innodbBufferPoolSize: innodbMemory,
          memoryLimit: containerMemory,
          status: containerState,
          mariadbStatus,
          containerName: container.name,
        },
      });
      result.updated++;
    } else {
      // Crear nuevo registro
      await this.prisma.mariaDBContainer.create({
        data: {
          serverId,
          clientName,
          slug,
          port,
          containerName: container.name,
          volumeName: this.extractVolumeName(container),
          networkName: this.extractNetworkName(container),
          innodbBufferPoolSize: innodbMemory,
          memoryLimit: containerMemory,
          templateId,
          mysqlRootPassword: 'synced', // Password no se puede recuperar
          status: containerState,
          mariadbStatus,
        },
      });
      result.created++;
    }
  }

  private async getOrCreateTemplate(
    mycnfContent: string,
    innodbMemory: string,
    containerName: string,
  ): Promise<string> {
    // Cada contenedor debe tener su propia plantilla única
    // No reutilizar plantillas existentes aunque tengan el mismo contenido

    // Crear nueva plantilla con formato my_PUERTO-CLIENTE
    const slug = this.extractSlugFromName(containerName);
    const port = this.extractPortFromSlug(slug);
    const clientName = this.extractClientNameFromSlug(slug);

    // Usar slug completo para nombre único: my_3306-cliente-nombre
    const templateName = `my_${slug}`;
    const templateDescription = `${port} - ${clientName}`;

    this.logger.log(
      `Creating template ${templateName} for container ${containerName}`,
    );

    const template = await this.prisma.mariaDBConfigTemplate.create({
      data: {
        name: templateName,
        description: templateDescription,
        configContent: mycnfContent || '# Empty config',
        innodbBufferPoolSize: innodbMemory,
        isDefault: false,
        createdBy: 'system',
      },
    });

    return template.id;
  }

  private extractSlugFromName(containerName: string): string {
    // Asume formato: mariadb-{slug}
    return containerName.replace(/^mariadb-/, '');
  }

  private extractPortFromSlug(slug: string): number {
    // Asume formato: {puerto}-{nombre-cliente}
    const match = slug.match(/^(\d+)-/);
    return match ? parseInt(match[1], 10) : 0;
  }

  private extractClientNameFromSlug(slug: string): string {
    // Asume formato: {puerto}-{nombre-cliente}
    const parts = slug.split('-');
    return parts.slice(1).join('-').toUpperCase();
  }

  private extractPort(container: any): number | null {
    if (container.ports && container.ports.length > 0) {
      return container.ports[0];
    }
    return null;
  }

  private extractVolumeName(container: any): string {
    if (container.mounts && container.mounts.length > 0) {
      return container.mounts[0].Name || `mariadb_${container.name}_data`;
    }
    return `mariadb_${container.name}_data`;
  }

  private extractNetworkName(container: any): string {
    return `mariadb_${container.name}_network`;
  }

  private mapContainerState(state: string): string {
    const stateMap: Record<string, string> = {
      running: 'running',
      exited: 'stopped',
      created: 'created',
      paused: 'paused',
      restarting: 'restarting',
    };
    return stateMap[state?.toLowerCase()] || 'unknown';
  }

  async scanContainersFromServer(serverId: string): Promise<any[]> {
    try {
      // Obtener lista de contenedores desde el agente
      const remoteContainers = await this.agentClient.listContainers(serverId);

      // Filtrar solo contenedores MariaDB
      const mariadbContainers = remoteContainers.filter(
        (c) => c.image?.includes('mariadb') || c.name?.startsWith('mariadb-'),
      );

      // Verificar cuáles ya existen en BD
      const containersWithStatus = await Promise.all(
        mariadbContainers.map(async (container) => {
          const slug = this.extractSlugFromName(container.name);
          const existing = await this.prisma.mariaDBContainer.findUnique({
            where: {
              serverId_slug: { serverId, slug },
            },
          });

          return {
            ...container,
            slug,
            port: this.extractPort(container),
            exists: !!existing,
            existingId: existing?.id,
          };
        }),
      );

      return containersWithStatus;
    } catch (error: any) {
      this.logger.error('Error scanning containers:', error);
      throw error;
    }
  }

  async importContainers(
    serverId: string,
    containerIds: string[],
  ): Promise<any> {
    const result: SyncResult = {
      total: containerIds.length,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };

    try {
      // Obtener lista completa de contenedores
      const remoteContainers = await this.agentClient.listContainers(serverId);

      // Filtrar solo los seleccionados
      const selectedContainers = remoteContainers.filter((c) =>
        containerIds.includes(c.id),
      );

      // Procesar cada contenedor
      for (const container of selectedContainers) {
        try {
          await this.processContainer(serverId, container, result);
        } catch (error: any) {
          this.logger.error(
            `Error importing container ${container.name}:`,
            error,
          );
          result.errors.push(`${container.name}: ${error.message}`);
          result.skipped++;
        }
      }

      return {
        success: true,
        message: `Imported ${result.created} containers, updated ${result.updated}, skipped ${result.skipped}`,
        result,
      };
    } catch (error: any) {
      this.logger.error('Error importing containers:', error);
      throw error;
    }
  }
}
