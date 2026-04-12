import { Client } from 'pg';
import { Logger } from '@nestjs/common';
import { ConnectionTestResult } from './mariadb-tester';

export class PostgreSQLTester {
  private readonly logger = new Logger(PostgreSQLTester.name);

  async testConnection(
    host: string,
    port: number,
    username: string,
    password: string,
    sslEnabled: boolean = false,
    sslConfig?: any,
  ): Promise<ConnectionTestResult> {
    const startTime = Date.now();
    let client: Client | null = null;

    try {
      this.logger.log(`Testing PostgreSQL connection to ${host}:${port}`);

      const config: any = {
        host,
        port,
        user: username,
        password,
        connectionTimeoutMillis: 10000,
      };

      if (sslEnabled && sslConfig) {
        config.ssl = {
          ca: sslConfig.ca,
          cert: sslConfig.cert,
          key: sslConfig.key,
          rejectUnauthorized: true,
        };
      }

      client = new Client(config);

      await client.connect();

      const result = await client.query('SELECT version()');
      const version = result.rows[0].version;

      const latency = Date.now() - startTime;

      await client.end();

      this.logger.log(
        `PostgreSQL connection successful: ${version} (${latency}ms)`,
      );

      return {
        success: true,
        message: 'Connection successful',
        latency,
        version,
      };
    } catch (error) {
      const latency = Date.now() - startTime;

      this.logger.error(`PostgreSQL connection failed: ${error.message}`);

      if (client) {
        try {
          await client.end();
        } catch (closeError) {}
      }

      return {
        success: false,
        message: this.getErrorMessage(error),
        latency,
        error: error.message,
      };
    }
  }

  private getErrorMessage(error: any): string {
    if (error.code === 'ECONNREFUSED') {
      return 'Connection refused. Server may be down or unreachable.';
    }
    if (error.code === 'ETIMEDOUT') {
      return 'Connection timeout. Check network connectivity.';
    }
    if (error.code === '28P01') {
      return 'Access denied. Invalid username or password.';
    }
    if (error.code === '3D000') {
      return 'Unknown database.';
    }
    if (error.code === 'ENOTFOUND') {
      return 'Host not found. Check hostname.';
    }

    return error.message || 'Unknown error';
  }
}
