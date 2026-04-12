import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateDatabaseServerDto } from './dto/create-database-server.dto';
import { UpdateDatabaseServerDto } from './dto/update-database-server.dto';
import { QueryDatabaseServersDto } from './dto/query-database-servers.dto';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { MariaDBTester } from './connection-testers/mariadb-tester';
import { MySQLTester } from './connection-testers/mysql-tester';
import { PostgreSQLTester } from './connection-testers/postgresql-tester';
import { ConnectionTestResult } from './connection-testers/mariadb-tester';
import * as crypto from 'crypto';

@Injectable()
export class DatabaseServersService {
  private readonly mariadbTester = new MariaDBTester();
  private readonly mysqlTester = new MySQLTester();
  private readonly postgresqlTester = new PostgreSQLTester();

  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService,
  ) {}

  async create(createDto: CreateDatabaseServerDto, userId?: string) {
    const encryptedPassword = this.encryptionService.encrypt(
      createDto.password,
    );

    const apiKey =
      createDto.monitoringMethod === 'passive' ? this.generateApiKey() : null;

    return this.prisma.databaseServer.create({
      data: {
        ...createDto,
        password: encryptedPassword,
        apiKey,
        createdBy: userId,
        updatedBy: userId,
      },
    });
  }

  async findAll(query: QueryDatabaseServersDto) {
    const {
      page = 1,
      limit = 20,
      search,
      engine,
      status,
      monitoringEnabled,
      containerId,
    } = query;
    const skip = (page - 1) * limit;

    const where: any = {
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { host: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (engine) {
      where.engine = engine;
    }

    if (status) {
      where.status = status;
    }

    if (monitoringEnabled !== undefined) {
      where.monitoringEnabled = monitoringEnabled === 'true';
    }

    if (containerId) {
      where.containerId = containerId;
    }

    const [data, total] = await Promise.all([
      this.prisma.databaseServer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          databases: {
            where: { deletedAt: null },
            select: { id: true, databaseName: true, status: true },
          },
        },
      }),
      this.prisma.databaseServer.count({ where }),
    ]);

    const sanitizedData = data.map((server) => ({
      ...server,
      password: undefined,
    }));

    return {
      data: sanitizedData,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const server = await this.prisma.databaseServer.findUnique({
      where: { id },
      include: {
        databases: {
          where: { deletedAt: null },
          orderBy: { databaseName: 'asc' },
        },
      },
    });

    if (!server || server.deletedAt) {
      throw new NotFoundException(`Database server with ID ${id} not found`);
    }

    return {
      ...server,
      password: undefined,
    };
  }

  async update(
    id: string,
    updateDto: UpdateDatabaseServerDto,
    userId?: string,
  ) {
    await this.findOne(id);

    const data: any = {
      ...updateDto,
      updatedBy: userId,
    };

    if (updateDto.password) {
      data.password = this.encryptionService.encrypt(updateDto.password);
    }

    const updated = await this.prisma.databaseServer.update({
      where: { id },
      data,
    });

    return {
      ...updated,
      password: undefined,
    };
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.databaseServer.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 'inactive',
      },
    });
  }

  async testConnection(id: string): Promise<ConnectionTestResult> {
    const server = await this.prisma.databaseServer.findUnique({
      where: { id },
    });

    if (!server || server.deletedAt) {
      throw new NotFoundException(`Database server with ID ${id} not found`);
    }

    const password = this.encryptionService.decrypt(server.password);

    let sslConfig = null;
    if (server.sslEnabled) {
      sslConfig = {
        ca: server.sslCa,
        cert: server.sslCert,
        key: server.sslKey,
      };
    }

    let result: ConnectionTestResult;

    switch (server.engine.toLowerCase()) {
      case 'mariadb':
        result = await this.mariadbTester.testConnection(
          server.host,
          server.port,
          server.username,
          password,
          server.sslEnabled,
          sslConfig,
        );
        break;

      case 'mysql':
        result = await this.mysqlTester.testConnection(
          server.host,
          server.port,
          server.username,
          password,
          server.sslEnabled,
          sslConfig,
        );
        break;

      case 'postgresql':
        result = await this.postgresqlTester.testConnection(
          server.host,
          server.port,
          server.username,
          password,
          server.sslEnabled,
          sslConfig,
        );
        break;

      default:
        throw new BadRequestException(
          `Unsupported database engine: ${server.engine}`,
        );
    }

    await this.prisma.databaseServer.update({
      where: { id },
      data: {
        lastCheckAt: new Date(),
        lastCheckStatus: result.success ? 'success' : 'failed',
      },
    });

    return result;
  }

  async getDecryptedPassword(id: string): Promise<string> {
    const server = await this.prisma.databaseServer.findUnique({
      where: { id },
    });

    if (!server) {
      throw new NotFoundException(`Database server with ID ${id} not found`);
    }

    return this.encryptionService.decrypt(server.password);
  }

  private generateApiKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}
