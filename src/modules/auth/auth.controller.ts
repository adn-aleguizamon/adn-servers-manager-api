import {
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { CallbackQueryDto } from './dto/callback-query.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUserDto } from './dto/auth-user.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  private readonly ssoApiUrl: string;
  private readonly clientId: string;
  private readonly redirectUri: string;
  private readonly frontendUrl: string;
  private readonly isProduction: boolean;

  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    this.ssoApiUrl = this.configService.get<string>('sso.apiUrl');
    this.clientId = this.configService.get<string>('sso.clientId');
    this.redirectUri = this.configService.get<string>('sso.redirectUri');
    this.frontendUrl = this.configService.get<string>('app.frontendUrl');
    this.isProduction =
      this.configService.get<string>('app.nodeEnv') === 'production';
  }

  @Get('login')
  @ApiOperation({ summary: 'Inicia flujo OAuth2 con SSO ADN' })
  @ApiResponse({
    status: 302,
    description: 'Redirige al SSO para autenticación',
  })
  login(@Res() res: Response) {
    const { codeVerifier, codeChallenge } = this.authService.generatePkce();
    const state = this.authService.generateState();

    res.cookie('oauth_code_verifier', codeVerifier, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: this.isProduction ? 'none' : 'lax',
      path: '/',
      maxAge: 10 * 60 * 1000, // 10 minutes
    });

    res.cookie('oauth_state', state, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: this.isProduction ? 'none' : 'lax',
      path: '/',
      maxAge: 10 * 60 * 1000, // 10 minutes
    });

    const baseUrl = this.ssoApiUrl.replace(/\/+$/, '');
    const ssoUrl = new URL(`${baseUrl}/oauth/authorize`);
    ssoUrl.searchParams.set('client_id', this.clientId);
    ssoUrl.searchParams.set('redirect_uri', this.redirectUri);
    ssoUrl.searchParams.set('response_type', 'code');
    ssoUrl.searchParams.set('code_challenge', codeChallenge);
    ssoUrl.searchParams.set('code_challenge_method', 'S256');
    ssoUrl.searchParams.set('state', state);

    this.logger.log(`Redirecting to SSO: ${ssoUrl.toString()}`);
    return res.redirect(ssoUrl.toString());
  }

  @Get('callback')
  @ApiOperation({ summary: 'Callback OAuth2 del SSO' })
  @ApiResponse({
    status: 302,
    description: 'Redirige al frontend con tokens en cookies',
  })
  async callback(
    @Query() query: CallbackQueryDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const { code, state } = query;

    // Check for error from SSO
    const ssoError = req.query.error as string | undefined;
    if (ssoError) {
      this.logger.error(`SSO returned error: ${ssoError}`);
      return res.redirect(
        `${this.frontendUrl}/signin?error=${encodeURIComponent(ssoError)}`,
      );
    }

    // Validate state
    const cookies = req.cookies as Record<string, string> | undefined;
    const storedState = cookies?.oauth_state;
    if (!storedState || storedState !== state) {
      this.logger.error('State mismatch in OAuth callback');
      return res.redirect(`${this.frontendUrl}/signin?error=invalid_state`);
    }

    // Get code_verifier
    const codeVerifier = cookies?.oauth_code_verifier;
    if (!codeVerifier) {
      this.logger.error('Missing code_verifier in OAuth callback');
      return res.redirect(
        `${this.frontendUrl}/signin?error=missing_code_verifier`,
      );
    }

    try {
      const tokens = await this.authService.exchangeCode(code, codeVerifier);

      // Set access_token cookie
      res.cookie('access_token', tokens.access_token, {
        httpOnly: true,
        secure: this.isProduction,
        sameSite: this.isProduction ? 'none' : 'lax',
        path: '/',
        maxAge: tokens.expires_in * 1000,
      });

      // Set refresh_token cookie
      res.cookie('refresh_token', tokens.refresh_token, {
        httpOnly: true,
        secure: this.isProduction,
        sameSite: this.isProduction ? 'none' : 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });

      // Clear temporary OAuth cookies
      res.clearCookie('oauth_code_verifier');
      res.clearCookie('oauth_state');

      this.logger.log('OAuth callback successful, redirecting to frontend');
      return res.redirect(`${this.frontendUrl}/callback`);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown error');
      this.logger.error(`OAuth callback failed: ${error.message}`);
      return res.redirect(
        `${this.frontendUrl}/signin?error=token_exchange_failed`,
      );
    }
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renueva tokens usando refresh_token' })
  @ApiResponse({ status: 200, description: 'Tokens renovados exitosamente' })
  @ApiResponse({
    status: 401,
    description: 'Refresh token inválido o expirado',
  })
  async refresh(@Req() req: Request, @Res() res: Response) {
    const cookies = req.cookies as Record<string, string> | undefined;
    const refreshToken = cookies?.refresh_token;
    if (!refreshToken) {
      return res.status(HttpStatus.UNAUTHORIZED).json({
        statusCode: 401,
        message: 'No refresh token provided',
      });
    }

    try {
      const tokens = await this.authService.refreshTokens(refreshToken);

      res.cookie('access_token', tokens.access_token, {
        httpOnly: true,
        secure: this.isProduction,
        sameSite: this.isProduction ? 'none' : 'lax',
        path: '/',
        maxAge: tokens.expires_in * 1000,
      });

      res.cookie('refresh_token', tokens.refresh_token, {
        httpOnly: true,
        secure: this.isProduction,
        sameSite: this.isProduction ? 'none' : 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });

      return res.json({ success: true });
    } catch {
      res.clearCookie('access_token');
      res.clearCookie('refresh_token');
      return res.status(HttpStatus.UNAUTHORIZED).json({
        statusCode: 401,
        message: 'Failed to refresh tokens',
      });
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SsoAuthGuard)
  @ApiOperation({ summary: 'Cierra sesión y revoca tokens' })
  @ApiResponse({ status: 200, description: 'Sesión cerrada exitosamente' })
  async logout(@Req() req: Request, @Res() res: Response) {
    const cookies = req.cookies as Record<string, string> | undefined;
    const refreshToken = cookies?.refresh_token;

    if (refreshToken) {
      await this.authService.revokeToken(refreshToken);
    }

    res.clearCookie('access_token');
    res.clearCookie('refresh_token');

    return res.json({ success: true });
  }

  @Get('me')
  @UseGuards(SsoAuthGuard)
  @ApiOperation({ summary: 'Obtiene datos del usuario autenticado' })
  @ApiResponse({ status: 200, description: 'Datos del usuario' })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  me(@CurrentUser() user: AuthUserDto) {
    return user;
  }
}
