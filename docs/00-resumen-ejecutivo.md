# 00 - Resumen Ejecutivo

## ADN Netcup Snapshot Manager

### Descripción del Proyecto

Sistema de automatización de snapshots para servidores Netcup, integrado al ecosistema ADN Software. El sistema permite configurar y ejecutar snapshots automáticos de servidores alojados en Netcup, con programación flexible (cron), monitoreo en tiempo real del estado de cada proceso, y un registro completo de auditoría.

### Problema que Resuelve

Netcup ofrece una interfaz gráfica (SCP) para gestionar servidores y crear snapshots manualmente. Sin embargo, **no provee un mecanismo nativo para automatizar la creación de snapshots**. Esto obliga a los administradores a:

- Crear snapshots manualmente cada vez
- Recordar apagar servidores con UEFI antes del snapshot
- No tener visibilidad centralizada del historial de snapshots automáticos
- No tener alertas ante fallos en el proceso

### Solución

Un sistema compuesto por:

- **Backend (NestJS)**: Scheduler que ejecuta tareas programadas de snapshots, interactúa con la API de Netcup, y gestiona la lógica de negocio (apagar servidor → crear snapshot → encender servidor → limpiar snapshots antiguos).
- **Frontend (Next.js)**: Panel de administración con una única sección "Netcup Snapshots" que permite:
  - Ver snapshots en curso y completados (en tiempo real vía Supabase Realtime)
  - Configurar servidores para generación automática de snapshots
  - Pausar/reanudar la automatización por servidor
  - Ver logs detallados de cada proceso
- **Base de datos (Supabase/PostgreSQL)**: Almacena únicamente la configuración de automatización, logs de procesos y auditoría. No duplica datos que se obtienen directamente de la API de Netcup.

### Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| **Frontend** | Next.js 15 + TypeScript + Tailwind CSS 4 + shadcn/ui |
| **Backend** | NestJS + TypeScript + Prisma ORM |
| **Base de datos** | Supabase (PostgreSQL) |
| **Tiempo real** | Supabase Realtime (WebSockets) |
| **Autenticación** | SSO ADN (OAuth2 + JWT) |
| **Scheduler** | @nestjs/schedule (cron jobs) |
| **UI Theme** | Metronic (Demo6Layout) - mismo que adn-sso-frontend |

### Autenticación

El sistema se integra con el **SSO de ADN Software** (`adn-sso-api` + `adn-sso-frontend`). No maneja usuarios propios. El flujo es:

1. Usuario accede al frontend del Snapshot Manager
2. Si no está autenticado, se redirige al SSO de ADN (`/oauth/authorize`)
3. El SSO valida credenciales y redirige de vuelta con un `authorization_code`
4. El frontend intercambia el code por tokens (`/oauth/token`)
5. El backend valida los tokens JWT emitidos por el SSO

### Principios de Diseño

- **No duplicar datos de Netcup**: Todo lo que se pueda obtener de la API de Netcup se consulta en tiempo real. Solo se almacena lo que Netcup no provee (configuración de automatización, logs internos).
- **Resiliencia**: Si un snapshot falla, el sistema intenta recuperar el servidor (encenderlo si quedó apagado) y notifica el error.
- **Auditoría completa**: Toda acción del usuario y del sistema queda registrada.
- **Mobile-first**: La interfaz está optimizada para desktop y mobile.
- **Escalabilidad**: Arquitectura modular NestJS con patrones de diseño sólidos.

### Alcance Funcional

| Funcionalidad | Incluida | Notas |
|--------------|----------|-------|
| Crear snapshots manuales | ❌ | Ya disponible en SCP de Netcup |
| Configurar snapshots automáticos | ✅ | Seleccionar servidor + cron + config |
| Ejecutar snapshots automáticos | ✅ | Scheduler con validaciones pre-snapshot |
| Pausar/reanudar automatización | ✅ | Por servidor individual |
| Ver estado en tiempo real | ✅ | Supabase Realtime |
| Ver historial de snapshots | ✅ | Datos de Netcup API + logs propios |
| Logs de auditoría | ✅ | Acciones de usuario y procesos del sistema |
| Limpieza automática de snapshots | ✅ | Por retención (días) y máximo de snapshots |
| Gestión de usuarios | ❌ | Delegado al SSO de ADN |
| Gestión de servidores | ❌ | Se usa la API de Netcup directamente |

### Documentos del Proyecto

| # | Documento | Descripción |
|---|-----------|-------------|
| 00 | resumen-ejecutivo.md | Este documento |
| 01 | arquitectura-sistema.md | Arquitectura general, diagramas de componentes |
| 02 | base-de-datos.md | Modelo de datos, schema Prisma, migraciones |
| 03 | api-endpoints.md | Endpoints del backend (nuestro API) |
| 04 | frontend.md | Diseño de pantallas, componentes, UX |
| 05 | integracion-sso.md | Flujo OAuth2 con ADN SSO |
| 06 | integracion-netcup.md | Endpoints de Netcup que usamos |
| 07 | automatizacion-snapshots.md | Lógica del scheduler, flujos, error handling |
| 08 | supabase-realtime.md | Configuración de tiempo real |
| 09 | configuracion-despliegue.md | Variables de entorno, deployment |
| 10 | plan-desarrollo.md | Issues, sprints, orden de implementación |
