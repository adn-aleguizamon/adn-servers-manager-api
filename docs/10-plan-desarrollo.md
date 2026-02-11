# 10 - Plan de Desarrollo

## Metodología

- **GitFlow**: `main` (producción), `develop` (staging), `feature/*` (desarrollo)
- **Sprints**: 2 semanas
- **Commits**: Conventional Commits (`feat:`, `fix:`, `docs:`, etc.)
- **PRs**: Obligatorios para merge a `develop` y `main`

## Fases del Proyecto

### Fase 1: Setup y Fundamentos (Sprint 1 - Semana 1-2)

**Objetivo**: Tener los dos proyectos corriendo con autenticación SSO funcional.

#### Backend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| B-001 | Crear proyecto NestJS con estructura base (módulos, config, prisma) | Alta | 4h |
| B-002 | Configurar Prisma con Supabase (schema, migraciones, seed) | Alta | 3h |
| B-003 | Implementar módulo `auth` - Integración OAuth2 con SSO ADN | Alta | 8h |
| B-004 | Implementar `SsoAuthGuard` para proteger endpoints | Alta | 3h |
| B-005 | Implementar módulo `health` con checks de BD y Netcup | Media | 2h |
| B-006 | Configurar CORS, rate limiting, cookie-parser | Alta | 2h |
| B-007 | Configurar Swagger/OpenAPI | Baja | 2h |

#### Frontend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| F-001 | Crear proyecto Next.js 15 con TypeScript, Tailwind CSS 4, shadcn/ui | Alta | 4h |
| F-002 | Configurar layout Metronic Demo6 (sidebar, header, theme) | Alta | 8h |
| F-003 | Implementar flujo OAuth SSO (signin, callback, auth provider) | Alta | 6h |
| F-004 | Configurar middleware de protección de rutas | Alta | 2h |
| F-005 | Configurar React Query provider | Media | 1h |
| F-006 | Configurar cliente Supabase (solo Realtime) | Media | 1h |

**Entregable**: Login funcional via SSO, layout base con sidebar "Netcup Snapshots".

---

### Fase 2: Integración Netcup (Sprint 2 - Semana 3-4)

**Objetivo**: Conexión funcional con la API de Netcup y CRUD de configuraciones.

#### Backend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| B-008 | Implementar módulo `netcup` - Cliente HTTP base con retry y auth | Alta | 6h |
| B-009 | Implementar `NetcupAuthService` - OAuth Device Flow | Alta | 6h |
| B-010 | Implementar `NetcupServersService` - Listar, detalle, start, stop | Alta | 4h |
| B-011 | Implementar `NetcupSnapshotsService` - Listar, crear, eliminar, dryrun | Alta | 4h |
| B-012 | Implementar `NetcupTasksService` - Polling de tareas | Alta | 3h |
| B-013 | Implementar módulo `snapshot-config` - CRUD completo | Alta | 8h |
| B-014 | Implementar módulo `audit-log` - Service + Controller | Alta | 4h |
| B-015 | Implementar `AuditLogInterceptor` para logging automático | Media | 3h |
| B-016 | Endpoints proxy de Netcup (servidores, snapshots) | Media | 3h |

#### Frontend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| F-007 | Pantalla de conexión Netcup OAuth (Device Flow UI) | Alta | 4h |
| F-008 | Tab "Configuraciones" - Lista de configs con cards | Alta | 6h |
| F-009 | Formulario crear/editar configuración de snapshot | Alta | 8h |
| F-010 | Componente `ServerSelector` (combobox con datos de Netcup) | Alta | 4h |
| F-011 | Componente `CronBuilder` (builder visual de cron) | Media | 6h |
| F-012 | Acciones: pausar/reanudar, eliminar config (con confirmación) | Alta | 3h |
| F-013 | Componente `StatusBadge` para estados | Media | 1h |

**Entregable**: CRUD completo de configuraciones, conexión con Netcup funcional.

---

### Fase 3: Motor de Automatización (Sprint 3 - Semana 5-6)

**Objetivo**: Snapshots automáticos funcionando end-to-end.

#### Backend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| B-017 | Implementar `SnapshotSchedulerService` - Cron jobs dinámicos | Alta | 8h |
| B-018 | Implementar `SnapshotExecutionService` - Orquestador completo | Alta | 12h |
| B-019 | Implementar flujo: validar → apagar → snapshot → encender → limpiar | Alta | 8h |
| B-020 | Implementar monitoreo de tareas Netcup (polling con progreso) | Alta | 4h |
| B-021 | Implementar manejo de errores y recuperación automática | Alta | 6h |
| B-022 | Implementar limpieza automática de snapshots antiguos | Alta | 4h |
| B-023 | Implementar lock por servidor (evitar ejecuciones simultáneas) | Alta | 3h |
| B-024 | Endpoints de ejecuciones (listar, detalle, activas) | Alta | 4h |

#### Frontend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| F-014 | Tab "Ejecuciones" - Sección "En curso" con progreso | Alta | 6h |
| F-015 | Tab "Ejecuciones" - Tabla de historial con filtros y paginación | Alta | 6h |
| F-016 | Detalle de ejecución con logs | Alta | 6h |
| F-017 | Componente `ProgressBar` animado | Media | 2h |
| F-018 | Componente `LogViewer` con colores por nivel | Media | 3h |

**Entregable**: Snapshots automáticos ejecutándose según programación, visible en el frontend.

---

### Fase 4: Tiempo Real y Pulido (Sprint 4 - Semana 7-8)

**Objetivo**: Experiencia en tiempo real, responsive, y calidad de producción.

#### Backend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| B-025 | Configurar Supabase Realtime (publicación, RLS) | Alta | 3h |
| B-026 | Tests unitarios para servicios críticos | Alta | 8h |
| B-027 | Tests E2E para flujos principales | Media | 6h |
| B-028 | Documentación Swagger completa | Media | 3h |
| B-029 | Optimización de queries y caching | Media | 4h |

#### Frontend

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| F-019 | Implementar hooks de Supabase Realtime | Alta | 4h |
| F-020 | Indicador de conexión Realtime | Media | 2h |
| F-021 | Responsive design completo (mobile, tablet, desktop) | Alta | 8h |
| F-022 | Dark mode completo | Media | 4h |
| F-023 | Loading states (skeletons) y error boundaries | Alta | 4h |
| F-024 | Empty states y mensajes de ayuda | Media | 2h |
| F-025 | Notificaciones toast para acciones del usuario | Media | 2h |
| F-026 | Tests E2E con Playwright (flujos principales) | Media | 6h |

**Entregable**: Sistema completo, responsive, con tiempo real y tests.

---

### Fase 5: Deployment y Go-Live (Sprint 5 - Semana 9-10)

| # | Issue | Prioridad | Estimación |
|---|-------|-----------|------------|
| D-001 | Configurar proyecto en Supabase (producción) | Alta | 2h |
| D-002 | Ejecutar migraciones en producción | Alta | 1h |
| D-003 | Registrar aplicación OAuth en SSO producción | Alta | 1h |
| D-004 | Configurar deployment (Railway o VPS) | Alta | 4h |
| D-005 | Configurar DNS y SSL | Alta | 2h |
| D-006 | Configurar CORS para producción | Alta | 1h |
| D-007 | Iniciar OAuth Device Flow con Netcup (producción) | Alta | 1h |
| D-008 | Smoke testing en producción | Alta | 2h |
| D-009 | Documentación de operaciones (README, runbooks) | Media | 4h |
| D-010 | Monitoreo y alertas básicas | Media | 4h |

**Entregable**: Sistema en producción, funcionando y monitoreado.

---

## Resumen de Estimaciones

| Fase | Backend | Frontend | DevOps | Total |
|------|---------|----------|--------|-------|
| Fase 1: Setup | 24h | 22h | - | 46h |
| Fase 2: Netcup + Config | 41h | 32h | - | 73h |
| Fase 3: Automatización | 49h | 23h | - | 72h |
| Fase 4: Realtime + Pulido | 24h | 32h | - | 56h |
| Fase 5: Deployment | - | - | 22h | 22h |
| **Total** | **138h** | **109h** | **22h** | **269h** |

> Estimación total: ~269 horas de desarrollo (~7 semanas a tiempo completo, ~10 semanas con buffer).

## Dependencias entre Issues

```
B-001 → B-002 → B-003 → B-004 (Setup → BD → Auth → Guard)
B-001 → B-008 → B-009, B-010, B-011, B-012 (Setup → Netcup client)
B-002 → B-013 → B-017 → B-018 (BD → Config CRUD → Scheduler → Execution)
B-010, B-011, B-012 → B-018 (Netcup services → Execution orchestrator)

F-001 → F-002 → F-003 → F-004 (Setup → Layout → Auth → Middleware)
F-001 → F-008 → F-009 (Setup → Config list → Config form)
B-013 → F-008 (Backend config CRUD → Frontend config list)
B-024 → F-014, F-015, F-016 (Backend execution endpoints → Frontend execution views)
B-025 → F-019 (Supabase Realtime config → Frontend Realtime hooks)
```

## Criterios de Aceptación Generales

### Código
- TypeScript estricto (no `any` excepto en tipos de terceros)
- ESLint + Prettier configurados y sin errores
- Cada módulo con su propio directorio y barrel exports
- DTOs con class-validator para toda entrada del usuario
- Manejo de errores consistente con HttpException

### Testing
- Servicios críticos con tests unitarios (>80% coverage)
- Flujos principales con tests E2E
- Mocks para API de Netcup en tests

### UX
- Toda acción destructiva requiere confirmación
- Loading states en toda operación async
- Mensajes de error claros y accionables
- Responsive en mobile, tablet y desktop
- Accesible (ARIA labels, keyboard navigation)

### Seguridad
- No exponer secrets en el frontend
- Validar JWT en cada request protegido
- Sanitizar toda entrada del usuario
- CORS restrictivo
- Rate limiting en endpoints públicos

## Riesgos y Mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|-------------|---------|------------|
| API de Netcup no disponible | Media | Alto | Retry con backoff, logs detallados, alertas |
| Token de Netcup expira sin renovar | Baja | Alto | Renovación proactiva, alerta si falla |
| Servidor queda apagado por error | Baja | Crítico | Recuperación automática, alerta inmediata |
| SSO de ADN no disponible | Baja | Alto | Cache de tokens JWT, refresh token |
| Supabase Realtime se desconecta | Media | Bajo | Reconexión automática, fallback a polling |
| Snapshot tarda más de 30 min | Baja | Medio | Timeout configurable, log de warning |
