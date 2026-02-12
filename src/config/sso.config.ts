import { registerAs } from '@nestjs/config';

export default registerAs('sso', () => ({
  apiUrl: process.env.SSO_API_URL,
  clientId: process.env.SSO_CLIENT_ID,
  clientSecret: process.env.SSO_CLIENT_SECRET,
  redirectUri: process.env.SSO_REDIRECT_URI,
  jwtSecret: process.env.SSO_JWT_SECRET,
}));
