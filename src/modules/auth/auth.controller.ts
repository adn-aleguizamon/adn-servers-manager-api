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
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { CallbackQueryDto } from './dto/callback-query.dto';
import { SsoAuthGuard } from '../../common/guards/sso-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/types/authenticated-user.type';

@ApiTags('auth')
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
  @ApiOperation({
    summary: 'Iniciar flujo OAuth2 con SSO ADN',
    description:
      'Redirige al usuario al SSO de ADN para autenticación mediante OAuth2 con PKCE',
  })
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
  @ApiOperation({
    summary: 'Callback OAuth2 del SSO',
    description:
      'Recibe el authorization code del SSO y lo intercambia por tokens de acceso',
  })
  @ApiResponse({
    status: 302,
    description: 'Redirige al frontend con tokens en cookies',
  })
  @ApiBadRequestResponse({ description: 'Estado inválido o código faltante' })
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

      // Clear temporary OAuth cookies
      res.clearCookie('oauth_code_verifier');
      res.clearCookie('oauth_state');

      // Set access and refresh tokens as cookies on the API domain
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

      // Redirect to frontend callback without tokens in URL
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
  @ApiOperation({
    summary: 'Renovar tokens de acceso',
    description:
      'Renueva el access token usando el refresh token almacenado en cookies',
  })
  @ApiResponse({ status: 200, description: 'Tokens renovados exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Refresh token inválido o expirado' })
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
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Cerrar sesión',
    description: 'Cierra la sesión del usuario y revoca los tokens en el SSO',
  })
  @ApiResponse({ status: 200, description: 'Sesión cerrada exitosamente' })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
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
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Obtener perfil del usuario',
    description: 'Retorna los datos del usuario autenticado desde el SSO',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos del usuario obtenidos exitosamente',
  })
  @ApiUnauthorizedResponse({ description: 'No autenticado' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Post('dev-login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '[DEV] Login de desarrollo',
    description:
      'Endpoint solo para desarrollo local. Simula un login sin SSO.',
  })
  @ApiResponse({ status: 200, description: 'Login de desarrollo exitoso' })
  async devLogin(@Res() res: Response) {
    const enableDevMode =
      this.configService.get<string>('dev.enableDevMode') === 'true';

    if (!enableDevMode) {
      return res.status(HttpStatus.FORBIDDEN).json({
        statusCode: 403,
        message: 'Dev mode is not enabled',
      });
    }

    // Setear una cookie fake para que el frontend sepa que está autenticado
    res.cookie('access_token', 'dev-mode-token', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 24 horas
    });

    this.logger.log('🔓 Dev login successful');

    return res.json({
      success: true,
      message: 'Dev mode login successful',
      user: {
        id: this.configService.get<string>('dev.mockUserId') || 'dev-user-123',
        email:
          this.configService.get<string>('dev.mockUserEmail') ||
          'dev@localhost.com',
        name:
          this.configService.get<string>('dev.mockUserName') ||
          'Developer User',
        role: this.configService.get<string>('dev.mockUserRole') || 'user',
        tenantId:
          this.configService.get<string>('dev.mockTenantId') ||
          'dev-tenant-123',
        tenantName:
          this.configService.get<string>('dev.mockTenantName') ||
          'Development Tenant',
      },
    });
  }
}
