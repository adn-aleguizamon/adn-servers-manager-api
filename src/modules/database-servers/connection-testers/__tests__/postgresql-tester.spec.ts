import { PostgreSQLTester } from '../postgresql-tester';

describe('PostgreSQLTester', () => {
  let tester: PostgreSQLTester;

  beforeEach(() => {
    tester = new PostgreSQLTester();
  });

  describe('testConnection', () => {
    it('should fail with invalid host', async () => {
      const result = await tester.testConnection(
        'invalid-host-that-does-not-exist',
        5432,
        'postgres',
        'password',
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('not found');
    });

    it('should fail with connection refused', async () => {
      const result = await tester.testConnection(
        'localhost',
        9999,
        'postgres',
        'password',
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('refused');
    });

    it.skip('should succeed with valid credentials', async () => {
      const result = await tester.testConnection(
        'localhost',
        5432,
        'postgres',
        'testpassword',
      );

      expect(result.success).toBe(true);
      expect(result.latency).toBeGreaterThan(0);
      expect(result.version).toBeDefined();
    });
  });
});
