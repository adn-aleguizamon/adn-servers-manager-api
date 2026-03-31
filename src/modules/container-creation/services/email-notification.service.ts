import { Injectable, Logger } from '@nestjs/common';

export interface EmailNotificationData {
  jobId: string;
  serverName: string;
  totalContainers: number;
  createdCount: number;
  failedCount: number;
  skippedCount: number;
  duration: number;
}

@Injectable()
export class EmailNotificationService {
  private readonly logger = new Logger(EmailNotificationService.name);

  async sendJobCompletionEmail(
    email: string,
    data: EmailNotificationData,
  ): Promise<boolean> {
    try {
      // TODO: Implementar con Resend o SendGrid
      // Por ahora solo loguear
      this.logger.log(`Email notification would be sent to: ${email}`);
      this.logger.log(`Job ${data.jobId} completed:`);
      this.logger.log(`- Server: ${data.serverName}`);
      this.logger.log(`- Total: ${data.totalContainers}`);
      this.logger.log(`- Created: ${data.createdCount}`);
      this.logger.log(`- Failed: ${data.failedCount}`);
      this.logger.log(`- Skipped: ${data.skippedCount}`);
      this.logger.log(`- Duration: ${data.duration}ms`);

      // Simular envío exitoso
      return true;
    } catch (error: any) {
      this.logger.error('Error sending email notification:', error);
      return false;
    }
  }

  private generateEmailHtml(data: EmailNotificationData): string {
    const status =
      data.failedCount > 0 ? 'completed with errors' : 'completed successfully';
    const statusColor = data.failedCount > 0 ? '#f59e0b' : '#10b981';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: ${statusColor}; color: white; padding: 20px; border-radius: 5px; }
            .content { background-color: #f9fafb; padding: 20px; margin-top: 20px; border-radius: 5px; }
            .stats { display: flex; justify-content: space-around; margin-top: 20px; }
            .stat { text-align: center; }
            .stat-value { font-size: 2em; font-weight: bold; color: ${statusColor}; }
            .stat-label { color: #6b7280; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Container Creation Job ${status}</h1>
            </div>
            <div class="content">
              <p><strong>Server:</strong> ${data.serverName}</p>
              <p><strong>Job ID:</strong> ${data.jobId}</p>
              <p><strong>Duration:</strong> ${Math.round(data.duration / 1000)}s</p>
              
              <div class="stats">
                <div class="stat">
                  <div class="stat-value">${data.totalContainers}</div>
                  <div class="stat-label">Total</div>
                </div>
                <div class="stat">
                  <div class="stat-value">${data.createdCount}</div>
                  <div class="stat-label">Created</div>
                </div>
                <div class="stat">
                  <div class="stat-value">${data.failedCount}</div>
                  <div class="stat-label">Failed</div>
                </div>
                <div class="stat">
                  <div class="stat-value">${data.skippedCount}</div>
                  <div class="stat-label">Skipped</div>
                </div>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }
}
