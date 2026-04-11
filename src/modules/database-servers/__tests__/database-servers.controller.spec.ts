import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseServersController } from '../database-servers.controller';
import { DatabaseServersService } from '../database-servers.service';
import { SsoAuthGuard } from '../../../common/guards/sso-auth.guard';

describe('DatabaseServersController', () => {
  let controller: DatabaseServersController;
  let service: DatabaseServersService;

  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    testConnection: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DatabaseServersController],
      providers: [
        {
          provide: DatabaseServersService,
          useValue: mockService,
        },
      ],
    })
      .overrideGuard(SsoAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DatabaseServersController>(
      DatabaseServersController,
    );
    service = module.get<DatabaseServersService>(DatabaseServersService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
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

      mockService.create.mockResolvedValue({ id: 'uuid', ...createDto });

      const result = await controller.create(createDto);

      expect(result).toBeDefined();
      expect(mockService.create).toHaveBeenCalledWith(createDto);
    });
  });

  describe('findAll', () => {
    it('should return all database servers', async () => {
      const mockResult = {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      };

      mockService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll({});

      expect(result).toEqual(mockResult);
      expect(mockService.findAll).toHaveBeenCalled();
    });
  });
});
