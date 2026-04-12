import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseServersService } from '../database-servers.service';
import { PrismaService } from '../../../database/prisma.service';
import { EncryptionService } from '../../../common/crypto/encryption.service';
import { NotFoundException } from '@nestjs/common';

describe('DatabaseServersService', () => {
  let service: DatabaseServersService;
  let prisma: PrismaService;

  const mockPrismaService = {
    databaseServer: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };

  const mockEncryptionService = {
    encrypt: jest.fn((password: string) => `encrypted_${password}`),
    decrypt: jest.fn((encrypted: string) =>
      encrypted.replace('encrypted_', ''),
    ),
    hash: jest.fn(),
    compareHash: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseServersService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: EncryptionService,
          useValue: mockEncryptionService,
        },
      ],
    }).compile();

    service = module.get<DatabaseServersService>(DatabaseServersService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a database server', async () => {
      const createDto = {
        name: 'test-server',
        engine: 'mariadb',
        host: 'localhost',
        port: 3306,
        username: 'root',
        password: 'password',
      };

      const expectedResult = {
        id: 'uuid',
        ...createDto,
        password: 'encrypted',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrismaService.databaseServer.create.mockResolvedValue(expectedResult);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(mockPrismaService.databaseServer.create).toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated database servers', async () => {
      const mockServers = [
        { id: '1', name: 'server1', deletedAt: null, databases: [] },
        { id: '2', name: 'server2', deletedAt: null, databases: [] },
      ];

      mockPrismaService.databaseServer.findMany.mockResolvedValue(mockServers);
      mockPrismaService.databaseServer.count.mockResolvedValue(2);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(mockPrismaService.databaseServer.findMany).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return a database server by id', async () => {
      const mockServer = {
        id: 'uuid',
        name: 'test-server',
        deletedAt: null,
        databases: [],
      };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(mockServer);

      const result = await service.findOne('uuid');

      expect(result).toBeDefined();
      expect(result.id).toBe('uuid');
    });

    it('should throw NotFoundException if server not found', async () => {
      mockPrismaService.databaseServer.findUnique.mockResolvedValue(null);

      await expect(service.findOne('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update a database server', async () => {
      const mockServer = {
        id: 'uuid',
        name: 'test-server',
        deletedAt: null,
        databases: [],
      };

      const updateDto = { name: 'updated-server' };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(mockServer);
      mockPrismaService.databaseServer.update.mockResolvedValue({
        ...mockServer,
        ...updateDto,
      });

      const result = await service.update('uuid', updateDto);

      expect(result.name).toBe('updated-server');
      expect(mockPrismaService.databaseServer.update).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should soft delete a database server', async () => {
      const mockServer = {
        id: 'uuid',
        name: 'test-server',
        deletedAt: null,
        databases: [],
      };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(mockServer);
      mockPrismaService.databaseServer.update.mockResolvedValue({
        ...mockServer,
        deletedAt: new Date(),
      });

      const result = await service.remove('uuid');

      expect(result.deletedAt).toBeDefined();
      expect(mockPrismaService.databaseServer.update).toHaveBeenCalledWith({
        where: { id: 'uuid' },
        data: expect.objectContaining({
          deletedAt: expect.any(Date),
          status: 'inactive',
        }),
      });
    });
  });

  describe('testConnection', () => {
    it('should test connection to MariaDB server', async () => {
      const mockServer = {
        id: 'uuid',
        engine: 'mariadb',
        host: 'localhost',
        port: 3306,
        username: 'root',
        password: 'encrypted_password',
        sslEnabled: false,
        deletedAt: null,
      };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(mockServer);
      mockEncryptionService.decrypt.mockReturnValue('plain-password');
      mockPrismaService.databaseServer.update.mockResolvedValue({});

      const result = await service.testConnection('uuid');

      expect(result).toBeDefined();
      expect(result.success).toBeDefined();
      expect(mockPrismaService.databaseServer.update).toHaveBeenCalledWith({
        where: { id: 'uuid' },
        data: {
          lastCheckAt: expect.any(Date),
          lastCheckStatus: expect.any(String),
        },
      });
    });

    it('should throw error for unsupported engine', async () => {
      const mockServer = {
        id: 'uuid',
        engine: 'mongodb',
        deletedAt: null,
      };

      mockPrismaService.databaseServer.findUnique.mockResolvedValue(mockServer);
      mockEncryptionService.decrypt.mockReturnValue('password');

      await expect(service.testConnection('uuid')).rejects.toThrow(
        'Unsupported database engine',
      );
    });
  });
});
