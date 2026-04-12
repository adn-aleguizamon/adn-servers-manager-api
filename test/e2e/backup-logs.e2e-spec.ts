import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { setupTestDatabase, cleanupTestDatabase } from '../setup/test-db';
import { seedTestData } from '../setup/seed-data';

describe('Backup Logs (e2e)', () => {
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

  it('should create a backup log with API key', async () => {
    const response = await request(app.getHttpServer())
      .post('/backup-logs')
      .set('X-API-Key', 'test-api-key-123')
      .send({
        databaseId: testDatabase.id,
        serverId: testServer.id,
        backupType: 'full',
        status: 'success',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        backupSize: 2048000,
        source: 'container',
      })
      .expect(201);

    expect(response.body).toHaveProperty('id');
    expect(response.body.backupType).toBe('full');
    expect(response.body.status).toBe('success');
  });

  it('should reject backup log without API key', async () => {
    await request(app.getHttpServer())
      .post('/backup-logs')
      .send({
        databaseId: testDatabase.id,
        serverId: testServer.id,
        backupType: 'full',
        status: 'success',
        startedAt: new Date().toISOString(),
        source: 'container',
      })
      .expect(401);
  });

  it('should get backup logs with pagination', async () => {
    const response = await request(app.getHttpServer())
      .get('/backup-logs')
      .query({ page: 1, limit: 10 })
      .expect(200);

    expect(response.body).toHaveProperty('data');
    expect(response.body).toHaveProperty('meta');
    expect(response.body.meta).toHaveProperty('page');
    expect(response.body.meta).toHaveProperty('limit');
  });

  it('should get backup statistics', async () => {
    const response = await request(app.getHttpServer())
      .get('/backup-logs/statistics')
      .expect(200);

    expect(response.body).toHaveProperty('totalBackups');
    expect(response.body).toHaveProperty('successfulBackups');
    expect(response.body).toHaveProperty('failedBackups');
  });
});
