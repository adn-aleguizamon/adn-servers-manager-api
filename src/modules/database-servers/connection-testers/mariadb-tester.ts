import * as mysql from 'mysql2/promise';
import { Logger } from '@nestjs/common';

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  latency?: number;
  version?: string;
  error?: string;
}

export class MariaDBTester {
  private readonly logger = new Logger(MariaDBTester.name);

  async testConnection(
    host: string,
    port: number,
    username: string,
    password: string,
    sslEnabled: boolean = false,
    sslConfig?: any,
  ): Promise<ConnectionTestResult> {
    const startTime = Date.now();
    let connection: mysql.Connection | null = null;

    try {
      this.logger.log(`Testing MariaDB connection to ${host}:${port}`);

      const config: mysql.ConnectionOptions = {
        host,
        port,
        user: username,
        password,
        connectTimeout: 10000,
      };

      if (sslEnabled && sslConfig) {
        config.ssl = {
          ca: sslConfig.ca,
          cert: sslConfig.cert,
          key: sslConfig.key,
          rejectUnauthorized: true,
        };
      }

      connection = await mysql.createConnection(config);

      const [rows] = await connection.query('SELECT VERSION() as version');
      const version = (rows as any)[0].version;

      const latency = Date.now() - startTime;

      await connection.end();

      this.logger.log(
        `MariaDB connection successful: ${version} (${latency}ms)`,
      );

      return {
        success: true,
        message: 'Connection successful',
        latency,
        version,
      };
    } catch (error) {
      const latency = Date.now() - startTime;

      this.logger.error(`MariaDB connection failed: ${error.message}`);

      if (connection) {
        try {
          await connection.end();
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
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      return 'Access denied. Invalid username or password.';
    }
    if (error.code === 'ER_BAD_DB_ERROR') {
      return 'Unknown database.';
    }
    if (error.code === 'ENOTFOUND') {
      return 'Host not found. Check hostname.';
    }

    return error.message || 'Unknown error';
  }
}
