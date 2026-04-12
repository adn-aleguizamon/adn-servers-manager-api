import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { setupTestDatabase, cleanupTestDatabase } from '../setup/test-db';
import { seedTestData } from '../setup/seed-data';

describe('Inventory (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = await setupTestDatabase();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    await seedTestData(prisma);
  });

  afterAll(async () => {
    await cleanupTestDatabase(prisma);
    await app.close();
  });

  it('should create an inventory cycle', async () => {
    const today = new Date().toISOString().split('T')[0];

    const response = await request(app.getHttpServer())
      .post('/inventory/cycles')
      .send({
        inventoryDate: today,
        triggeredBy: 'manual',
        triggeredByUser: 'test@example.com',
      })
      .expect(201);

    expect(response.body).toHaveProperty('id');
    expect(response.body.status).toBe('pending');
  });

  it('should get all inventory cycles with pagination', async () => {
    const response = await request(app.getHttpServer())
      .get('/inventory/cycles')
      .query({ page: 1, limit: 10 })
      .expect(200);

    expect(response.body).toHaveProperty('data');
    expect(response.body).toHaveProperty('meta');
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('should get latest inventory cycle', async () => {
    const response = await request(app.getHttpServer())
      .get('/inventory/cycles/latest')
      .expect(200);

    if (response.body) {
      expect(response.body).toHaveProperty('inventoryDate');
    }
  });

  it('should get inventory cycle by id', async () => {
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    const createResponse = await request(app.getHttpServer())
      .post('/inventory/cycles')
      .send({
        inventoryDate: tomorrow,
        triggeredBy: 'manual',
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .get(`/inventory/cycles/${createResponse.body.id}`)
      .expect(200);

    expect(response.body).toHaveProperty('id');
    expect(response.body.id).toBe(createResponse.body.id);
  });
});
