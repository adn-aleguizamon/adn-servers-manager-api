import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseSyncService } from '../database-sync.service';
import { PrismaService } from '../../../database/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { HttpService } from '@nestjs/axios';
import { of } from 'rxjs';
import { EncryptionService } from '../../../common/crypto/encryption.service';

describe('DatabaseSyncService', () => {
  let service: DatabaseSyncService;

  const mockPrismaService = {
    server: {
      findMany: jest.fn(),
    },
    databaseServer: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    database: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  const mockHttpService = {
    get: jest.fn(),
  };

  const mockEncryptionService = {
    encrypt: jest.fn((password: string) => `encrypted_${password}`),
    decrypt: jest.fn((encrypted: string) =>
      encrypted.replace('encrypted_', ''),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseSyncService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EventEmitter2,
          useValue: mockEventEmitter,
        },
        {
          provide: HttpService,
          useValue: mockHttpService,
        },
        {
          provide: EncryptionService,
          useValue: mockEncryptionService,
        },
      ],
    }).compile();

    service = module.get<DatabaseSyncService>(DatabaseSyncService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('syncAll', () => {
    it('should sync all servers', async () => {
      const mockServers = [
        {
          id: 'server-1',
          name: 'server-01',
          ipAddress: '192.168.1.100',
          agentPort: 3001,
          agentApiKey: 'test-key',
          status: 'active',
          enabled: true,
        },
      ];

      const mockDiscoveryData = {
        mariadbContainers: [
          {
            containerName: 'mariadb-test',
            containerId: 'docker-123',
            status: 'running',
            mariadbVersion: '10.11.6',
            port: 3306,
            rootPassword: 'password',
            databases: [
              {
                databaseName: 'test_db',
                charset: 'utf8mb4',
                collation: 'utf8mb4_unicode_ci',
                sizeBytes: 1024,
                tableCount: 10,
              },
            ],
          },
        ],
      };

      mockPrismaService.server.findMany.mockResolvedValue(mockServers);
      mockHttpService.get.mockReturnValue(of({ data: mockDiscoveryData }));
      mockPrismaService.databaseServer.findFirst.mockResolvedValue(null);
      mockPrismaService.databaseServer.create.mockResolvedValue({
        id: 'db-server-1',
        name: 'mariadb-test',
      });
      mockPrismaService.database.findMany.mockResolvedValue([]);
      mockPrismaService.database.create.mockResolvedValue({
        id: 'db-1',
        databaseName: 'test_db',
      });

      const result = await service.syncAll('manual');

      expect(result.status).toBe('completed');
      expect(result.totalServers).toBe(1);
      expect(result.processedServers).toBe(1);
      expect(result.createdDatabases).toBe(1);
      expect(mockEventEmitter.emit).toHaveBeenCalled();
    });

    it('should handle server errors gracefully', async () => {
      const mockServers = [
        {
          id: 'server-1',
          name: 'server-01',
          ipAddress: '192.168.1.100',
          agentPort: 3001,
          agentApiKey: 'test-key',
          status: 'active',
          enabled: true,
        },
      ];

      mockPrismaService.server.findMany.mockResolvedValue(mockServers);
      mockHttpService.get.mockReturnValue(
        of({
          data: {
            error: 'Connection failed',
          },
        }),
      );

      const result = await service.syncAll('manual');

      expect(result.status).toBe('completed');
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('syncServer', () => {
    it('should create new database server', async () => {
      const mockServer = {
        id: 'server-1',
        name: 'server-01',
        ipAddress: '192.168.1.100',
        agentPort: 3001,
        agentApiKey: 'test-key',
      };

      const mockDiscoveryData = {
        mariadbContainers: [
          {
            containerName: 'mariadb-new',
            containerId: 'docker-456',
            status: 'running',
            mariadbVersion: '10.11.6',
            port: 3306,
            rootPassword: 'newpassword',
            databases: [],
          },
        ],
      };

      mockHttpService.get.mockReturnValue(of({ data: mockDiscoveryData }));
      mockPrismaService.databaseServer.findFirst.mockResolvedValue(null);
      mockPrismaService.databaseServer.create.mockResolvedValue({
        id: 'db-server-2',
        name: 'mariadb-new',
      });
      mockPrismaService.database.findMany.mockResolvedValue([]);

      const progress = {
        syncId: 'test-sync',
        status: 'running' as const,
        totalServers: 1,
        processedServers: 0,
        totalDatabases: 0,
        createdDatabases: 0,
        updatedDatabases: 0,
        deactivatedDatabases: 0,
        reactivatedDatabases: 0,
        errors: [],
        startedAt: new Date(),
      };

      await service['syncServer'](mockServer, progress);

      expect(mockPrismaService.databaseServer.create).toHaveBeenCalled();
      expect(mockEncryptionService.encrypt).toHaveBeenCalledWith('newpassword');
    });
  });
});
