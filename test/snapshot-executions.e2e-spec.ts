import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { generateTestJWT, TEST_USERS } from './helpers/test-utils';

describe('Snapshot Executions (e2e)', () => {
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

  describe('GET /api/snapshot-executions', () => {
    it('debe retornar lista de ejecuciones', () => {
      return request(app.getHttpServer())
        .get('/api/snapshot-executions')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(Array.isArray(res.body.data)).toBe(true);
          expect(res.body).toHaveProperty('meta');
        });
    });

    it('debe soportar filtros por status', () => {
      return request(app.getHttpServer())
        .get('/api/snapshot-executions?status=COMPLETED')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
    });
  });

  describe('GET /api/snapshot-executions/active', () => {
    it('debe retornar lista de ejecuciones activas', () => {
      return request(app.getHttpServer())
        .get('/api/snapshot-executions/active')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('data');
          expect(Array.isArray(res.body.data)).toBe(true);
        });
    });
  });
});
