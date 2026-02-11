# 09 - Configuración y Despliegue

## Variables de Entorno

### Backend (.env)

```env
# ========================================
# GENERAL
# ========================================
NODE_ENV=development
PORT=4000
API_PREFIX=api

# ========================================
# SUPABASE (PostgreSQL)
# ========================================
# Conexión pooled (para queries normales)
DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.co:6543/postgres?pgbouncer=true"
# Conexión directa (para migraciones)
DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.co:5432/postgres"

# ========================================
# SSO ADN (OAuth2)
# ========================================
SSO_API_URL=https://sso-api.sistemasadn.com
SSO_CLIENT_ID=netcup-snapshot-manager
SSO_CLIENT_SECRET=secret-generado-para-esta-app
SSO_REDIRECT_URI=http://localhost:4000/api/auth/callback
SSO_JWT_SECRET=mismo-jwt-secret-del-sso

# ========================================
# FRONTEND URL
# ========================================
FRONTEND_URL=http://localhost:3001

# ========================================
# NETCUP API
# ========================================
NETCUP_API_BASE_URL=https://www.servercontrolpanel.de/api/v1
NETCUP_OAUTH_TOKEN_URL=https://www.servercontrolpanel.de/oauth/token
NETCUP_OAUTH_DEVICE_URL=https://www.servercontrolpanel.de/oauth/device

# ========================================
# SNAPSHOT AUTOMATION
# ========================================
SNAPSHOT_AUTOMATION_ENABLED=true
SNAPSHOT_MAX_CONCURRENT=3
SNAPSHOT_TASK_TIMEOUT_MINUTES=30
SNAPSHOT_SERVER_TIMEOUT_MINUTES=5
SNAPSHOT_POLL_INTERVAL_SECONDS=10

# ========================================
# CORS
# ========================================
CORS_ORIGIN=http://localhost:3001

# ========================================
# RATE LIMITING
# ========================================
THROTTLE_TTL=60
THROTTLE_LIMIT=100

# ========================================
# LOGGING
# ========================================
LOG_LEVEL=debug
```

### Frontend (.env)

```env
# ========================================
# API BACKEND
# ========================================
NEXT_PUBLIC_API_URL=http://localhost:4000

# ========================================
# SSO
# ========================================
NEXT_PUBLIC_SSO_URL=https://sso.sistemasadn.com

# ========================================
# SUPABASE (solo Realtime)
# ========================================
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT-REF].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# ========================================
# APP
# ========================================
NEXT_PUBLIC_APP_NAME="Netcup Snapshot Manager"
NEXT_PUBLIC_APP_URL=http://localhost:3001
```

## Estructura de Repositorios

Se recomienda mantener **dos repositorios separados**:

```
adn-software/
├── adn-netcup-snapshots-api/       # Backend NestJS
└── adn-netcup-snapshots-frontend/  # Frontend Next.js
```

### Backend - Estructura de Proyecto

```
adn-netcup-snapshots-api/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── config/
│   ├── common/
│   ├── database/
│   └── modules/
│       ├── auth/
│       ├── netcup/
│       ├── snapshot-config/
│       ├── snapshot-execution/
│       ├── audit-log/
│       └── health/
├── test/
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── nest-cli.json
├── package.json
├── tsconfig.json
└── README.md
```

### Frontend - Estructura de Proyecto

```
adn-netcup-snapshots-frontend/
├── app/
│   ├── (auth)/
│   │   ├── signin/page.tsx
│   │   └── callback/page.tsx
│   ├── (protected)/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── snapshots/
│   ├── components/
│   └── layout.tsx
├── components/
│   ├── ui/                  # shadcn/ui
│   ├── snapshots/
│   └── common/
├── hooks/
├── services/
├── providers/
├── lib/
├── css/
├── public/
├── .env.example
├── .gitignore
├── components.json
├── next.config.mjs
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

## Dependencias del Backend

```json
{
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/config": "^3.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/jwt": "^10.0.0",
    "@nestjs/passport": "^10.0.0",
    "@nestjs/platform-express": "^10.0.0",
    "@nestjs/schedule": "^4.0.0",
    "@nestjs/swagger": "^7.0.0",
    "@nestjs/terminus": "^10.0.0",
    "@nestjs/throttler": "^5.0.0",
    "@prisma/client": "^6.0.0",
    "axios": "^1.6.0",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.0",
    "cookie-parser": "^1.4.6",
    "cron": "^3.1.0",
    "passport": "^0.7.0",
    "passport-jwt": "^4.0.1",
    "reflect-metadata": "^0.2.0",
    "rxjs": "^7.8.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.0.0",
    "@nestjs/testing": "^10.0.0",
    "@types/cookie-parser": "^1.4.0",
    "@types/cron": "^2.0.0",
    "@types/express": "^4.17.0",
    "@types/node": "^20.0.0",
    "prisma": "^6.0.0",
    "typescript": "^5.0.0"
  }
}
```

## Dependencias del Frontend

```json
{
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@supabase/supabase-js": "^2.0.0",
    "@tanstack/react-query": "^5.0.0",
    "@radix-ui/react-dialog": "^1.0.0",
    "@radix-ui/react-dropdown-menu": "^2.0.0",
    "@radix-ui/react-select": "^2.0.0",
    "@radix-ui/react-tabs": "^1.0.0",
    "@radix-ui/react-tooltip": "^1.0.0",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.0.0",
    "cmdk": "^1.0.0",
    "date-fns": "^3.0.0",
    "lucide-react": "^0.400.0",
    "react-hook-form": "^7.0.0",
    "sonner": "^1.0.0",
    "tailwind-merge": "^2.0.0",
    "zod": "^3.0.0",
    "@hookform/resolvers": "^3.0.0",
    "next-themes": "^0.3.0",
    "cronstrue": "^2.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/react": "^19.0.0",
    "autoprefixer": "^10.0.0",
    "postcss": "^8.0.0",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.0.0"
  }
}
```

## Docker

### Backend Dockerfile

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
COPY --from=builder /app/prisma ./prisma
EXPOSE 4000
CMD ["node", "dist/main.js"]
```

### docker-compose.yml (Desarrollo)

```yaml
version: '3.8'

services:
  api:
    build: ./adn-netcup-snapshots-api
    ports:
      - "4000:4000"
    env_file:
      - ./adn-netcup-snapshots-api/.env
    volumes:
      - ./adn-netcup-snapshots-api/src:/app/src
    command: npm run start:dev

  frontend:
    build: ./adn-netcup-snapshots-frontend
    ports:
      - "3001:3001"
    env_file:
      - ./adn-netcup-snapshots-frontend/.env
    volumes:
      - ./adn-netcup-snapshots-frontend:/app
      - /app/node_modules
    command: npm run dev
```

## Deployment en Producción

### Opción 1: Railway (recomendado, consistente con SSO)

El SSO de ADN ya usa Railway. Se recomienda mantener consistencia:

```
Railway Project: adn-netcup-snapshots
├── Service: api (NestJS)
│   ├── Build: Dockerfile
│   ├── Port: 4000
│   └── Env vars: desde Railway dashboard
└── Service: frontend (Next.js)
    ├── Build: next build
    ├── Port: 3001
    └── Env vars: desde Railway dashboard
```

### Opción 2: VPS (Netcup)

Dado que el sistema gestiona servidores Netcup, podría desplegarse en un VPS de Netcup:

```
VPS Netcup
├── Docker Compose
│   ├── api (NestJS)
│   ├── frontend (Next.js)
│   └── nginx (reverse proxy)
└── SSL: Let's Encrypt
```

## Ambientes

| Ambiente | Backend URL | Frontend URL | Supabase |
|----------|------------|-------------|----------|
| **Desarrollo** | http://localhost:4000 | http://localhost:3001 | Supabase local o branch |
| **Staging** | https://api-staging.snapshots.sistemasadn.com | https://staging.snapshots.sistemasadn.com | Supabase staging branch |
| **Producción** | https://api.snapshots.sistemasadn.com | https://snapshots.sistemasadn.com | Supabase production |

## Checklist de Despliegue

### Primera vez

- [ ] Crear proyecto en Supabase
- [ ] Configurar variables de entorno en Supabase
- [ ] Ejecutar migraciones Prisma (`npx prisma migrate deploy`)
- [ ] Habilitar Realtime en tablas `snapshot_executions` y `snapshot_logs`
- [ ] Configurar RLS policies
- [ ] Registrar aplicación OAuth en SSO (`adn_applications`)
- [ ] Registrar servicio en SSO (`services_catalog`)
- [ ] Asignar servicio al tenant (`tenant_services`)
- [ ] Configurar CORS en el backend
- [ ] Configurar DNS para dominios
- [ ] Configurar SSL/HTTPS
- [ ] Iniciar OAuth Device Flow con Netcup (primera conexión)
- [ ] Verificar health check del backend
- [ ] Verificar conexión Realtime del frontend

### Cada deploy

- [ ] Ejecutar migraciones pendientes
- [ ] Verificar variables de entorno actualizadas
- [ ] Verificar health check post-deploy
- [ ] Verificar que el scheduler recargó las configuraciones

## Monitoreo

### Logs

- **Backend**: Logs estructurados con NestJS Logger
- **Frontend**: Console logs + error boundary
- **Supabase**: Logs en el dashboard de Supabase

### Health Checks

- `GET /api/health` - Estado general del backend
- Verificar que el scheduler tiene jobs activos
- Verificar que la conexión con Netcup está autenticada
- Verificar que la conexión a Supabase está activa

### Alertas (futuro)

- Snapshot falló → Email/Slack notification
- Servidor quedó apagado → Alerta crítica
- Token de Netcup expiró → Alerta alta
- Backend caído → Alerta crítica
