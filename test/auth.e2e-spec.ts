import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { generateTestJWT, TEST_USERS } from './helpers/test-utils';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();

    adminToken = generateTestJWT(TEST_USERS.admin);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/auth/me', () => {
    it('debe retornar datos del usuario con token válido', () => {
      return request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('email', TEST_USERS.admin.email);
          expect(res.body).toHaveProperty('role', TEST_USERS.admin.role);
          expect(res.body).toHaveProperty('id');
        });
    });
  });
});
