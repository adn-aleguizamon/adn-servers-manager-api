import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';

@Injectable()
export class MariadbTemplatesService {
  constructor(private prisma: PrismaService) {}

  async create(createTemplateDto: CreateTemplateDto) {
    // Si se marca como default, desmarcar otros
    if (createTemplateDto.isDefault) {
      await this.prisma.mariaDBConfigTemplate.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.prisma.mariaDBConfigTemplate.create({
      data: createTemplateDto,
    });
  }

  async findAll() {
    const templates = await this.prisma.mariaDBConfigTemplate.findMany({
      include: {
        containers: {
          select: {
            server: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          distinct: ['serverId'],
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });

    // Transformar para incluir lista de servidores únicos
    return templates.map((template) => {
      const servers = template.containers
        .map((c) => c.server)
        .filter(
          (server, index, self) =>
            index === self.findIndex((s) => s.id === server.id),
        );

      return {
        ...template,
        servers,
        containers: undefined, // No enviar todos los contenedores
      };
    });
  }

  async findOne(id: string) {
    const template = await this.prisma.mariaDBConfigTemplate.findUnique({
      where: { id },
    });

    if (!template) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }

    return template;
  }

  async findDefault() {
    const template = await this.prisma.mariaDBConfigTemplate.findFirst({
      where: { isDefault: true },
    });

    if (!template) {
      throw new NotFoundException('No default template found');
    }

    return template;
  }

  async update(id: string, updateTemplateDto: UpdateTemplateDto) {
    await this.findOne(id); // Verificar que existe

    // Si se marca como default, desmarcar otros
    if (updateTemplateDto.isDefault) {
      await this.prisma.mariaDBConfigTemplate.updateMany({
        where: {
          isDefault: true,
          NOT: { id },
        },
        data: { isDefault: false },
      });
    }

    return this.prisma.mariaDBConfigTemplate.update({
      where: { id },
      data: updateTemplateDto,
    });
  }

  async remove(id: string) {
    const template = await this.findOne(id);

    // No permitir eliminar la plantilla por defecto si es la única
    if (template.isDefault) {
      const count = await this.prisma.mariaDBConfigTemplate.count();
      if (count === 1) {
        throw new BadRequestException('Cannot delete the only template');
      }
    }

    return this.prisma.mariaDBConfigTemplate.delete({
      where: { id },
    });
  }

  async extractInnodbMemory(configContent: string): Promise<string | null> {
    const match = configContent.match(/^innodb_buffer_pool_size\s*=\s*(.+)$/m);
    return match ? match[1].trim() : null;
  }
}
