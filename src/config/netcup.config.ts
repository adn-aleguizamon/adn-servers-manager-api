import { registerAs } from '@nestjs/config';

export default registerAs('netcup', () => ({
  apiBaseUrl:
    process.env.NETCUP_API_BASE_URL ||
    'https://www.servercontrolpanel.de/scp-core/api/v1',
  oauthTokenUrl:
    process.env.NETCUP_OAUTH_TOKEN_URL ||
    'https://www.servercontrolpanel.de/realms/scp/protocol/openid-connect/token',
  oauthDeviceUrl:
    process.env.NETCUP_OAUTH_DEVICE_URL ||
    'https://www.servercontrolpanel.de/realms/scp/protocol/openid-connect/auth/device',
  oauthRevokeUrl:
    process.env.NETCUP_OAUTH_REVOKE_URL ||
    'https://www.servercontrolpanel.de/realms/scp/protocol/openid-connect/revoke',
  oauthUserInfoUrl:
    process.env.NETCUP_OAUTH_USERINFO_URL ||
    'https://www.servercontrolpanel.de/realms/scp/protocol/openid-connect/userinfo',
  automationEnabled: process.env.SNAPSHOT_AUTOMATION_ENABLED === 'true',
  maxConcurrent: parseInt(process.env.SNAPSHOT_MAX_CONCURRENT, 10) || 3,
  taskTimeoutMinutes:
    parseInt(process.env.SNAPSHOT_TASK_TIMEOUT_MINUTES, 10) || 30,
  serverTimeoutMinutes:
    parseInt(process.env.SNAPSHOT_SERVER_TIMEOUT_MINUTES, 10) || 5,
  pollIntervalSeconds:
    parseInt(process.env.SNAPSHOT_POLL_INTERVAL_SECONDS, 10) || 10,
}));
