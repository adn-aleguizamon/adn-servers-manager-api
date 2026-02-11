# 05 - Integración con SSO de ADN

## Contexto

El ecosistema ADN Software utiliza un sistema de autenticación centralizada (SSO) compuesto por:

- **adn-sso-api** (NestJS): Backend que gestiona usuarios, tenants, API keys, y provee OAuth2 + JWT
- **adn-sso-frontend** (Next.js): Panel de administración con login, gestión de usuarios, etc.

Nuestro sistema (Netcup Snapshot Manager) es un **servicio satélite** que se integra al SSO como una aplicación OAuth2 registrada.

## Flujo de Autenticación

### OAuth2 Authorization Code con PKCE

```
┌──────────┐     ┌──────────────┐     ┌──────────────┐
│ Frontend │     │  Backend     │     │  SSO API     │
│ (Next.js)│     │  (NestJS)    │     │  (adn-sso)   │
└────┬─────┘     └──────┬───────┘     └──────┬───────┘
     │                  │                    │
     │ 1. Click Login   │                    │
     │─────────────────>│                    │
     │                  │                    │
     │ 2. Redirect      │                    │
     │<─────────────────│                    │
     │  /oauth/authorize?client_id=...       │
     │  &redirect_uri=...&response_type=code │
     │  &code_challenge=...&state=...        │
     │                  │                    │
     │ 3. Redirect to SSO Login              │
     │──────────────────────────────────────>│
     │                  │                    │
     │ 4. User logs in at SSO                │
     │                  │                    │
     │ 5. SSO redirects back with code       │
     │<──────────────────────────────────────│
     │  /callback?code=AUTH_CODE&state=...   │
     │                  │                    │
     │ 6. Send code     │                    │
     │─────────────────>│                    │
     │                  │ 7. Exchange code    │
     │                  │ POST /oauth/token   │
     │                  │───────────────────>│
     │                  │                    │
     │                  │ 8. Tokens response │
     │                  │<───────────────────│
     │                  │  {access_token,    │
     │                  │   refresh_token}   │
     │                  │                    │
     │ 9. Set cookies   │                    │
     │<─────────────────│                    │
     │  + user info     │                    │
     │                  │                    │
     │ 10. Redirect /snapshots               │
     │                  │                    │
```

## Registro de la Aplicación en el SSO

Para que nuestro sistema funcione como servicio satélite, se debe registrar en la tabla `adn_applications` del SSO:

```sql
INSERT INTO adn_applications (
  id,
  service_id,
  name,
  description,
  client_secret,
  redirect_uris,
  allowed_origins,
  access_token_ttl,
  refresh_token_ttl,
  logo_url,
  app_url,
  is_active
) VALUES (
  'netcup-snapshot-manager',
  'netcup-snapshots',           -- service_id en services_catalog
  'Netcup Snapshot Manager',
  'Sistema de automatización de snapshots para servidores Netcup',
  '$2b$10$...',                  -- bcrypt hash del client_secret
  ARRAY[
    'http://localhost:3001/callback',           -- desarrollo
    'https://snapshots.sistemasadn.com/callback' -- producción
  ],
  ARRAY[
    'http://localhost:3001',
    'https://snapshots.sistemasadn.com'
  ],
  3600,                          -- access_token TTL: 1 hora
  2592000,                       -- refresh_token TTL: 30 días
  '/media/logos/netcup-snapshots.svg',
  'https://snapshots.sistemasadn.com',
  true
);
```

También se debe registrar el servicio en `services_catalog`:

```sql
INSERT INTO services_catalog (
  id, name, description, category, status, is_internal
) VALUES (
  'netcup-snapshots',
  'Netcup Snapshot Manager',
  'Automatización de snapshots para servidores Netcup',
  'infrastructure',
  'active',
  true
);
```

Y asignar el servicio al tenant de ADN:

```sql
INSERT INTO tenant_services (
  tenant_id, service_id, status
) VALUES (
  'uuid-del-tenant-adn',
  'netcup-snapshots',
  'active'
);
```

## Implementación en el Backend (NestJS)

### Configuración

```typescript
// src/config/sso.config.ts
export default registerAs('sso', () => ({
  apiUrl: process.env.SSO_API_URL,           // https://sso-api.sistemasadn.com
  clientId: process.env.SSO_CLIENT_ID,       // 'netcup-snapshot-manager'
  clientSecret: process.env.SSO_CLIENT_SECRET,
  redirectUri: process.env.SSO_REDIRECT_URI, // http://localhost:3001/callback
  jwtSecret: process.env.SSO_JWT_SECRET,     // Mismo JWT_SECRET del SSO
}));
```

### Guard de Autenticación SSO

```typescript
// src/common/guards/sso-auth.guard.ts
@Injectable()
export class SsoAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    
    // Extraer token de cookie o header Authorization
    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException();

    try {
      // Verificar JWT con el mismo secret del SSO
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get('sso.jwtSecret'),
      });
      
      request.user = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenant_id,
        tenantName: payload.tenant_name,
      };
      
      return true;
    } catch {
      throw new UnauthorizedException('Token SSO inválido o expirado');
    }
  }

  private extractToken(request: Request): string | null {
    // 1. Intentar cookie
    const cookieToken = request.cookies?.access_token;
    if (cookieToken) return cookieToken;
    
    // 2. Intentar header Authorization
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }
    
    return null;
  }
}
```

### Controller de Auth

```typescript
// src/modules/auth/auth.controller.ts
@Controller('auth')
export class AuthController {
  
  @Get('login')
  async login(@Res() res: Response) {
    // Generar PKCE
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    const state = crypto.randomBytes(16).toString('hex');
    
    // Guardar en sesión temporal (o cookie segura)
    // ...
    
    // Redirigir al SSO
    const ssoUrl = new URL('/oauth/authorize', this.ssoApiUrl);
    ssoUrl.searchParams.set('client_id', this.clientId);
    ssoUrl.searchParams.set('redirect_uri', this.redirectUri);
    ssoUrl.searchParams.set('response_type', 'code');
    ssoUrl.searchParams.set('code_challenge', codeChallenge);
    ssoUrl.searchParams.set('code_challenge_method', 'S256');
    ssoUrl.searchParams.set('state', state);
    
    return res.redirect(ssoUrl.toString());
  }

  @Get('callback')
  async callback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() res: Response,
  ) {
    // Validar state
    // ...
    
    // Intercambiar code por tokens
    const tokens = await this.authService.exchangeCode(code);
    
    // Setear cookies
    res.cookie('access_token', tokens.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: tokens.expires_in * 1000,
    });
    
    res.cookie('refresh_token', tokens.refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
    
    return res.redirect(this.frontendUrl);
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res() res: Response) {
    const refreshToken = req.cookies?.refresh_token;
    const tokens = await this.authService.refreshTokens(refreshToken);
    
    // Actualizar cookies
    // ...
    
    return { success: true };
  }

  @Post('logout')
  @UseGuards(SsoAuthGuard)
  async logout(@Req() req: Request, @Res() res: Response) {
    const refreshToken = req.cookies?.refresh_token;
    
    // Revocar en SSO
    await this.authService.revokeToken(refreshToken);
    
    // Limpiar cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    
    return { success: true };
  }

  @Get('me')
  @UseGuards(SsoAuthGuard)
  async me(@Req() req: Request) {
    return req.user;
  }
}
```

### Service de Auth

```typescript
// src/modules/auth/auth.service.ts
@Injectable()
export class AuthService {
  constructor(private readonly httpService: HttpService) {}

  async exchangeCode(code: string) {
    const response = await this.httpService.axiosRef.post(
      `${this.ssoApiUrl}/oauth/token`,
      {
        grant_type: 'authorization_code',
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.redirectUri,
        code_verifier: this.getStoredCodeVerifier(),
      },
    );
    return response.data;
  }

  async refreshTokens(refreshToken: string) {
    const response = await this.httpService.axiosRef.post(
      `${this.ssoApiUrl}/oauth/token`,
      {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      },
    );
    return response.data;
  }

  async revokeToken(refreshToken: string) {
    await this.httpService.axiosRef.post(
      `${this.ssoApiUrl}/oauth/revoke`,
      {
        token: refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      },
    );
  }
}
```

## Implementación en el Frontend (Next.js)

### Middleware de Protección

```typescript
// middleware.ts
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  const publicRoutes = ['/signin', '/callback'];
  const isPublicRoute = publicRoutes.some(r => pathname.startsWith(r));
  
  const authToken = request.cookies.get('access_token')?.value;
  
  if (!isPublicRoute && !authToken) {
    return NextResponse.redirect(new URL('/signin', request.url));
  }
  
  if (isPublicRoute && authToken && pathname !== '/callback') {
    return NextResponse.redirect(new URL('/snapshots', request.url));
  }
  
  return NextResponse.next();
}
```

### Auth Provider

```typescript
// providers/auth-provider.tsx
'use client';

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Verificar sesión al montar
    fetchUser();
  }, []);

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        setUser(await res.json());
      }
    } finally {
      setIsLoading(false);
    }
  };

  const login = () => {
    window.location.href = '/api/auth/login';
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
    window.location.href = '/signin';
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
```

## Variables de Entorno

### Backend (.env)

```env
# SSO ADN
SSO_API_URL=https://sso-api.sistemasadn.com
SSO_CLIENT_ID=netcup-snapshot-manager
SSO_CLIENT_SECRET=secret-generado-para-esta-app
SSO_REDIRECT_URI=http://localhost:4000/api/auth/callback
SSO_JWT_SECRET=mismo-jwt-secret-del-sso

# Frontend URL (para redirect después del login)
FRONTEND_URL=http://localhost:3001
```

### Frontend (.env)

```env
# Backend API
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SSO_URL=https://sso.sistemasadn.com
```

## Payload del JWT del SSO

El JWT emitido por el SSO contiene:

```json
{
  "sub": "uuid-del-usuario",
  "email": "usuario@adn.com",
  "name": "Juan Pérez",
  "role": "admin",
  "tenant_id": "uuid-del-tenant",
  "tenant_name": "ADN Software",
  "app_id": "netcup-snapshot-manager",
  "iat": 1707600000,
  "exp": 1707603600
}
```

## Roles y Permisos

Los roles vienen del SSO. En nuestro sistema los interpretamos así:

| Rol SSO | Permisos en Snapshot Manager |
|---------|------------------------------|
| `superadmin` | Acceso total |
| `admin` | Crear, editar, eliminar configs. Ver todo. |
| `operator` | Crear, editar configs. Pausar/reanudar. Ver todo. |
| `viewer` | Solo lectura. Ver configs, ejecuciones y logs. |

## Consideraciones de Seguridad

1. **Tokens en cookies HttpOnly**: No accesibles desde JavaScript
2. **PKCE**: Protección contra interceptación del authorization code
3. **State parameter**: Protección CSRF
4. **SameSite=Strict**: Cookies no se envían en requests cross-origin
5. **Secure flag**: Cookies solo se envían por HTTPS en producción
6. **Token rotation**: Refresh token se rota en cada uso
7. **JWT verification**: Se verifica firma, expiración y claims
