import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateDatabaseServerDto } from './dto/create-database-server.dto';
import { UpdateDatabaseServerDto } from './dto/update-database-server.dto';
import { QueryDatabaseServersDto } from './dto/query-database-servers.dto';
import { GetConfigDto } from './dto/get-config.dto';
import { RegisterServerDto } from './dto/register-server.dto';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { MariaDBTester } from './connection-testers/mariadb-tester';
import { MySQLTester } from './connection-testers/mysql-tester';
import { PostgreSQLTester } from './connection-testers/postgresql-tester';
import { ConnectionTestResult } from './connection-testers/mariadb-tester';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class DatabaseServersService {
  private readonly mariadbTester = new MariaDBTester();
  private readonly mysqlTester = new MySQLTester();
  private readonly postgresqlTester = new PostgreSQLTester();

  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService,
    private configService: ConfigService,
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
      limit = 50,
      search,
      engine,
      status,
      monitoringEnabled,
      backupEnabled,
      containerId,
      port,
      sortBy = 'createdAt',
      sortOrder = 'desc',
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

    if (backupEnabled !== undefined) {
      where.backupEnabled = backupEnabled === 'true';
    }

    if (containerId) {
      where.containerId = containerId;
    }

    if (port) {
      where.port = port;
    }

    // Construir orderBy dinámico
    const orderBy: any = {};
    const validSortFields = ['name', 'port', 'status', 'createdAt', 'updatedAt'];
    if (validSortFields.includes(sortBy)) {
      orderBy[sortBy] = sortOrder;
    } else {
      orderBy.createdAt = 'desc';
    }

    const [data, total] = await Promise.all([
      this.prisma.databaseServer.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          databases: {
            where: { deletedAt: null },
            select: { id: true, databaseName: true, status: true },
          },
          server: {
            select: {
              id: true,
              name: true,
            },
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

    // Convertir BigInt a Number para evitar error de serialización JSON
    const databases = server.databases.map((db) => ({
      ...db,
      sizeBytes: db.sizeBytes ? Number(db.sizeBytes) : null,
    }));

    return {
      ...server,
      password: undefined,
      databases,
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

  /**
   * Register or update database server from container
   * Auto-discovers databases and returns credentials
   */
  async registerServer(registerDto: RegisterServerDto) {
    const { host, port, rootPassword, containerName, mariadbVersion } =
      registerDto;

    // Check if server already exists
    let server = await this.prisma.databaseServer.findFirst({
      where: {
        host,
        port,
        deletedAt: null,
      },
    });

    const encryptedPassword = this.encryptionService.encrypt(rootPassword);
    let isNew = false;

    if (!server) {
      // Create new server
      const name =
        containerName || `mariadb-${port}-${host.replace(/\./g, '-')}`;
      server = await this.prisma.databaseServer.create({
        data: {
          name,
          description: `MariaDB Server - ${name}`,
          engine: 'mariadb',
          host,
          port,
          username: 'root',
          password: encryptedPassword,
          sslEnabled: false,
          monitoringEnabled: true,
          backupEnabled: true,
          monitoringMethod: 'passive',
          apiKey: this.generateApiKey(),
          status: 'active',
          metadata: {
            mariadbVersion: mariadbVersion || 'unknown',
            autoRegistered: true,
          },
        },
      });
      isNew = true;
    } else {
      // Update existing server
      server = await this.prisma.databaseServer.update({
        where: { id: server.id },
        data: {
          password: encryptedPassword,
          status: 'active',
          metadata: {
            ...(typeof server.metadata === 'object' ? server.metadata : {}),
            mariadbVersion: mariadbVersion || 'unknown',
            lastAutoUpdate: new Date().toISOString(),
          },
          updatedAt: new Date(),
        },
      });
    }

    // Discover databases directly
    let databases = [];
    try {
      const mysql = require('mysql2/promise');
      const connection = await mysql.createConnection({
        host,
        port,
        user: 'root',
        password: rootPassword,
        connectTimeout: 10000,
      });

      // Get list of databases (excluding system databases)
      const [rows] = await connection.query(
        "SHOW DATABASES WHERE `Database` NOT IN ('mysql', 'information_schema', 'performance_schema', 'sys')",
      );
      const discoveredDatabases = (rows as any[]).map((row) => row.Database);

      await connection.end();

      // Sync discovered databases
      for (const dbName of discoveredDatabases) {
        let db = await this.prisma.database.findFirst({
          where: {
            serverId: server.id,
            databaseName: dbName,
          },
        });

        if (!db) {
          // Create new database
          db = await this.prisma.database.create({
            data: {
              serverId: server.id,
              databaseName: dbName,
              monitoringEnabled: true,
              backupEnabled: true,
              status: 'active',
              healthStatus: 'unknown',
            },
          });
        } else if (db.deletedAt) {
          // Reactivate deleted database
          db = await this.prisma.database.update({
            where: { id: db.id },
            data: {
              deletedAt: null,
              status: 'active',
              updatedAt: new Date(),
            },
          });
        }

        databases.push({
          name: db.databaseName,
          id: db.id,
          envVar: `DBID_${db.databaseName}`,
        });
      }

      // Deactivate databases that no longer exist
      const existingDbs = await this.prisma.database.findMany({
        where: {
          serverId: server.id,
          deletedAt: null,
        },
      });

      for (const db of existingDbs) {
        if (!discoveredDatabases.includes(db.databaseName)) {
          await this.prisma.database.update({
            where: { id: db.id },
            data: {
              deletedAt: new Date(),
              status: 'inactive',
            },
          });
        }
      }
    } catch (error) {
      // If discovery fails, just return existing databases
      const existingDbs = await this.prisma.database.findMany({
        where: {
          serverId: server.id,
          deletedAt: null,
        },
        select: {
          id: true,
          databaseName: true,
        },
      });

      databases = existingDbs.map((db) => ({
        name: db.databaseName,
        id: db.id,
        envVar: `DBID_${db.databaseName}`,
      }));
    }

    const apiUrl =
      this.configService.get<string>('app.apiUrl') ||
      'https://qa.sm-api.apps-adn.com/api';

    return {
      serverId: server.id,
      apiKey: server.apiKey,
      apiUrl,
      isNew,
      databases,
    };
  }

  /**
   * Get configuration for container auto-setup
   * Returns server ID, API key, and database IDs for a container to auto-configure itself
   */
  async getConfigForContainer(getConfigDto: GetConfigDto) {
    const { host, port, databaseName } = getConfigDto;

    // Find server by host and port
    const server = await this.prisma.databaseServer.findFirst({
      where: {
        host,
        port,
        deletedAt: null,
      },
      include: {
        databases: {
          where: {
            status: 'active',
            ...(databaseName && { databaseName }),
          },
          select: {
            id: true,
            databaseName: true,
          },
        },
      },
    });

    if (!server) {
      throw new NotFoundException(
        `Database server not found with host ${host} and port ${port}`,
      );
    }

    if (!server.apiKey) {
      throw new BadRequestException(
        'This server does not have an API key configured. Please ensure the server is configured with passive monitoring method.',
      );
    }

    // Get API URL from config
    const apiUrl = this.configService.get<string>('app.apiUrl') || 'https://qa.sm-api.apps-adn.com/api';

    // Format databases with environment variable names
    const databases = server.databases.map((db) => ({
      name: db.databaseName,
      id: db.id,
      envVar: `DBID_${db.databaseName}`,
    }));

    return {
      serverId: server.id,
      apiKey: server.apiKey,
      apiUrl,
      databases,
    };
  }

  private generateApiKey(): string {
    return `sk_live_${crypto.randomBytes(32).toString('hex')}`;
  }
}
