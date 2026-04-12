import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { setupTestDatabase, cleanupTestDatabase } from '../setup/test-db';
import { seedTestData } from '../setup/seed-data';

describe('Complete Flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let testServer: any;
  let testDatabase: any;

  beforeAll(async () => {
    prisma = await setupTestDatabase();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const seedData = await seedTestData(prisma);
    testServer = seedData.server;
    testDatabase = seedData.database;
  });

  afterAll(async () => {
    await cleanupTestDatabase(prisma);
    await app.close();
  });

  it('should complete full monitoring workflow', async () => {
    const today = new Date().toISOString().split('T')[0];

    const backupResponse = await request(app.getHttpServer())
      .post('/backup-logs')
      .set('X-API-Key', 'test-api-key-123')
      .send({
        databaseId: testDatabase.id,
        serverId: testServer.id,
        backupType: 'full',
        status: 'success',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        backupSize: 1024000,
        source: 'container',
      })
      .expect(201);

    expect(backupResponse.body).toHaveProperty('id');
    expect(backupResponse.body.status).toBe('success');

    const healthResponse = await request(app.getHttpServer())
      .post('/health-logs')
      .set('X-API-Key', 'test-api-key-123')
      .send({
        databaseId: testDatabase.id,
        serverId: testServer.id,
        status: 'healthy',
        checkedAt: new Date().toISOString(),
        totalTables: 10,
        tablesWithErrors: 0,
        source: 'container',
      })
      .expect(201);

    expect(healthResponse.body).toHaveProperty('id');
    expect(healthResponse.body.status).toBe('healthy');

    const inventoryResponse = await request(app.getHttpServer())
      .post('/inventory/cycles')
      .send({
        inventoryDate: today,
        triggeredBy: 'manual',
      })
      .expect(201);

    expect(inventoryResponse.body).toHaveProperty('id');
    expect(inventoryResponse.body.status).toBe('pending');

    await new Promise((resolve) => setTimeout(resolve, 3000));

    const cycleResponse = await request(app.getHttpServer())
      .get(`/inventory/cycles/${inventoryResponse.body.id}`)
      .expect(200);

    expect(cycleResponse.body.status).toMatch(/completed|in_progress/);
    expect(cycleResponse.body.totalDatabases).toBeGreaterThanOrEqual(1);
  });

  it('should retrieve backup logs with filters', async () => {
    const response = await request(app.getHttpServer())
      .get('/backup-logs')
      .query({ status: 'success', limit: 10 })
      .expect(200);

    expect(response.body).toHaveProperty('data');
    expect(response.body).toHaveProperty('meta');
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('should retrieve health logs with filters', async () => {
    const response = await request(app.getHttpServer())
      .get('/health-logs')
      .query({ status: 'healthy', limit: 10 })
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
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('inventoryDate');
    }
  });
});
