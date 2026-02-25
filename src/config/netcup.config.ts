import { registerAs } from '@nestjs/config';

export default registerAs('netcup', () => ({
  apiBaseUrl:
    process.env.NETCUP_API_BASE_URL ||
    'https://www.servercontrolpanel.de/api/v1',
  oauthTokenUrl:
    process.env.NETCUP_OAUTH_TOKEN_URL ||
    'https://www.servercontrolpanel.de/oauth/token',
  oauthDeviceUrl:
    process.env.NETCUP_OAUTH_DEVICE_URL ||
    'https://www.servercontrolpanel.de/oauth/device',
  oauthClientId: process.env.NETCUP_OAUTH_CLIENT_ID,
  oauthClientSecret: process.env.NETCUP_OAUTH_CLIENT_SECRET,
  automationEnabled: process.env.SNAPSHOT_AUTOMATION_ENABLED === 'true',
  maxConcurrent: parseInt(process.env.SNAPSHOT_MAX_CONCURRENT, 10) || 3,
  taskTimeoutMinutes:
    parseInt(process.env.SNAPSHOT_TASK_TIMEOUT_MINUTES, 10) || 30,
  serverTimeoutMinutes:
    parseInt(process.env.SNAPSHOT_SERVER_TIMEOUT_MINUTES, 10) || 5,
  pollIntervalSeconds:
    parseInt(process.env.SNAPSHOT_POLL_INTERVAL_SECONDS, 10) || 10,
}));
