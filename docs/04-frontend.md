# 04 - Frontend

## Stack Tecnológico

| Tecnología | Versión | Uso |
|-----------|---------|-----|
| Next.js | 15.x | Framework React con App Router |
| React | 19.x | UI Library |
| TypeScript | 5.8.x | Tipado estático |
| Tailwind CSS | 4.x | Estilos utilitarios |
| shadcn/ui | latest | Componentes UI (Radix UI base) |
| Lucide Icons | latest | Iconografía |
| React Query | 5.x | Estado del servidor, cache, mutations |
| Supabase JS | 2.x | Cliente Realtime (solo WebSocket) |
| Inter | - | Tipografía (Google Fonts) |

## Layout y Estética

El frontend debe replicar la misma estética del **adn-sso-frontend**, que usa el tema **Metronic Demo6Layout**:

- **Sidebar izquierdo** colapsable con logo ADN Software
- **Header** con info del usuario (nombre, avatar, logout)
- **Fuente**: Inter
- **Colores**: Zinc base (shadcn/ui default), variables CSS del tema Metronic
- **Dark/Light mode**: Soporte completo
- **Responsive**: Mobile-first, sidebar se convierte en drawer en mobile

### Sidebar

El sidebar solo tiene **una opción**:

```
┌─────────────────────┐
│  🔷 ADN Software    │
│                     │
│  📸 Netcup Snapshots│  ← Única opción
│                     │
│                     │
│                     │
│                     │
│  ─────────────────  │
│  👤 Juan Pérez      │
│  Cerrar sesión      │
└─────────────────────┘
```

## Pantallas

### 1. Login / Redirect SSO

**Ruta:** `/signin`

No es una pantalla de login propia. Simplemente redirige al SSO de ADN:

```
Usuario accede → /signin → Redirect a SSO ADN → Login → Callback → /snapshots
```

### 2. Callback OAuth

**Ruta:** `/callback`

Página invisible que recibe el `authorization_code` del SSO, lo intercambia por tokens y redirige a `/snapshots`.

### 3. Dashboard de Snapshots (Pantalla Principal)

**Ruta:** `/snapshots`

Esta es la pantalla principal y única del sistema. Se divide en **dos tabs**:

#### Tab 1: "Ejecuciones" (default)

Muestra el estado de los snapshots en tiempo real.

```
┌─────────────────────────────────────────────────────────────┐
│  Netcup Snapshots                                           │
│                                                             │
│  [Ejecuciones]  [Configuraciones]                           │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  🟢 En curso (2)                                            │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 📸 NUBE11 (831117)          CREATING_SNAPSHOT  45%  │   │
│  │    auto-831117-2026-02-11   ████████░░░░░░░░░  ⏱ 5m │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │ 📸 NUBE4 (811309)           SHUTTING_DOWN      20%  │   │
│  │    auto-811309-2026-02-11   ████░░░░░░░░░░░░░  ⏱ 1m │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  📋 Historial                          [Filtros ▼] [🔍]    │
│  ┌──────────┬──────────┬────────┬──────────┬────────────┐  │
│  │ Servidor │ Snapshot │ Estado │ Duración │ Fecha      │  │
│  ├──────────┼──────────┼────────┼──────────┼────────────┤  │
│  │ NUBE11   │ auto-... │ ✅ OK  │ 15 min   │ 11/02 2:00│  │
│  │ NUBE4    │ auto-... │ ✅ OK  │ 12 min   │ 11/02 2:00│  │
│  │ NUBE11   │ auto-... │ ❌ FAIL│ 3 min    │ 10/02 2:00│  │
│  │ NUBE4    │ auto-... │ ✅ OK  │ 14 min   │ 10/02 2:00│  │
│  └──────────┴──────────┴────────┴──────────┴────────────┘  │
│                                                             │
│  [← Anterior]  Página 1 de 5  [Siguiente →]               │
└─────────────────────────────────────────────────────────────┘
```

**Funcionalidades:**
- Sección "En curso" se actualiza en **tiempo real** via Supabase Realtime
- Barra de progreso animada
- Tiempo transcurrido en vivo
- Click en una ejecución abre el detalle con logs
- Filtros: por servidor, por estado, por rango de fechas
- Paginación

#### Tab 2: "Configuraciones"

Gestión de las configuraciones de snapshots automáticos.

```
┌─────────────────────────────────────────────────────────────┐
│  Netcup Snapshots                                           │
│                                                             │
│  [Ejecuciones]  [Configuraciones]                           │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Servidores configurados (3)        [+ Agregar servidor]   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 🖥️ NUBE11 (831117)                                  │   │
│  │ Cron: 0 2 * * * (Diario a las 2:00 AM)    🟢 Activo│   │
│  │ Disco: vda | Offline | Shutdown+Start               │   │
│  │ Retención: 30 días / máx 10 snapshots               │   │
│  │ Último: ✅ hace 8 horas | Próximo: en 16 horas      │   │
│  │                          [⏸ Pausar] [✏️ Editar] [🗑️]│   │
│  ├─────────────────────────────────────────────────────┤   │
│  │ 🖥️ NUBE4 (811309)                                   │   │
│  │ Cron: 0 3 * * 1 (Lunes a las 3:00 AM)     🟡 Pausa │   │
│  │ Disco: vda | Offline | Shutdown+Start               │   │
│  │ Retención: 15 días / máx 5 snapshots                │   │
│  │ Último: ✅ hace 3 días | Próximo: pausado            │   │
│  │                         [▶️ Reanudar] [✏️ Editar] [🗑️]│   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 4. Formulario de Configuración

**Ruta:** `/snapshots/configs/new` y `/snapshots/configs/:id/edit`

Se abre como modal o página completa (responsive).

```
┌─────────────────────────────────────────────────────────────┐
│  Nueva configuración de snapshot automático                 │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Servidor Netcup *                                          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 🔍 Buscar servidor...                          ▼   │   │
│  │  ┌──────────────────────────────────────────────┐   │   │
│  │  │ 🖥️ NUBE11 (831117) - running - 159.195.75.30│   │   │
│  │  │ 🖥️ NUBE7 (821045) - running - 159.195.75.31 │   │   │
│  │  └──────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Programación *                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Frecuencia: [Diario ▼]                              │   │
│  │ Hora: [02:00 ▼]                                     │   │
│  │ Zona horaria: [America/Caracas ▼]                   │   │
│  │                                                     │   │
│  │ Expresión cron resultante: 0 2 * * *                │   │
│  │ Próximas 3 ejecuciones:                             │   │
│  │   - 12/02/2026 02:00 AM                             │   │
│  │   - 13/02/2026 02:00 AM                             │   │
│  │   - 14/02/2026 02:00 AM                             │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Configuración del Snapshot                                 │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Disco: [vda ▼]                                      │   │
│  │ ☐ Snapshot online (sin apagar servidor)             │   │
│  │ ☑ Apagar servidor antes del snapshot                │   │
│  │ ☑ Encender servidor después del snapshot            │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Retención                                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Días de retención: [30]                             │   │
│  │ Máximo de snapshots: [10]                           │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Descripción (opcional)                                     │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ Backup nocturno del servidor NUBE11                 │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│                              [Cancelar]  [💾 Guardar]      │
└─────────────────────────────────────────────────────────────┘
```

**Notas del formulario:**
- El selector de servidor carga datos en vivo de la API de Netcup
- Servidores que ya tienen config se muestran deshabilitados
- El campo de programación tiene un builder visual (frecuencia + hora) que genera la expresión cron
- Se muestran las próximas 3 ejecuciones calculadas
- Si se selecciona "Snapshot online", se deshabilitan las opciones de apagar/encender
- Validación en tiempo real

### 5. Detalle de Ejecución

**Ruta:** `/snapshots/:executionId`

```
┌─────────────────────────────────────────────────────────────┐
│  ← Volver                                                   │
│                                                             │
│  Ejecución: auto-831117-2026-02-11                         │
│  Servidor: NUBE11 (831117)                                  │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Estado: ✅ COMPLETED                                       │
│  Inicio: 11/02/2026 02:00:00 AM                            │
│  Fin: 11/02/2026 02:15:00 AM                               │
│  Duración: 15 minutos                                       │
│  Tamaño: 10.0 GB                                            │
│  Trigger: Scheduler (automático)                            │
│                                                             │
│  Resumen:                                                   │
│  ☑ Servidor apagado antes del snapshot                      │
│  ☑ Servidor encendido después del snapshot                  │
│  ☑ 2 snapshots antiguos eliminados                          │
│                                                             │
│  ─────────────────────────────────────────────────────────  │
│  📋 Logs del proceso                                        │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ 02:00:00 ℹ️ Iniciando ejecución de snapshot         │   │
│  │ 02:00:01 ℹ️ Validación pre-snapshot exitosa         │   │
│  │ 02:00:02 ℹ️ Apagando servidor (shutdownBefore=true) │   │
│  │ 02:00:47 ℹ️ Servidor apagado exitosamente (45s)     │   │
│  │ 02:00:48 ℹ️ Snapshot creado, esperando tarea Netcup │   │
│  │ 02:13:48 ℹ️ Tarea de Netcup completada (13 min)     │   │
│  │ 02:14:00 ℹ️ Servidor encendido exitosamente         │   │
│  │ 02:14:30 ℹ️ Limpieza: 2 snapshots eliminados        │   │
│  │ 02:15:00 ℹ️ Ejecución completada exitosamente       │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

**Si la ejecución está en curso**, los logs se actualizan en tiempo real y la barra de progreso se anima.

## Componentes Principales

### Componentes de UI (shadcn/ui)

| Componente | Uso |
|-----------|-----|
| `Button` | Acciones (guardar, cancelar, pausar, etc.) |
| `Card` | Contenedores de configs y ejecuciones |
| `Table` | Historial de ejecuciones |
| `Dialog` | Confirmaciones (eliminar config) |
| `Select` | Selectores (servidor, frecuencia, disco) |
| `Input` | Campos de texto |
| `Switch` | Toggles (online snapshot, shutdown, etc.) |
| `Badge` | Estados (COMPLETED, FAILED, RUNNING, etc.) |
| `Progress` | Barra de progreso de ejecución |
| `Tabs` | Ejecuciones / Configuraciones |
| `Tooltip` | Info adicional |
| `Sonner` | Notificaciones toast |
| `Skeleton` | Loading states |
| `Pagination` | Paginación de tablas |
| `Command` | Selector de servidor (combobox searchable) |
| `Sheet` | Sidebar mobile |
| `DropdownMenu` | Menú de acciones por config |

### Componentes Custom

| Componente | Descripción |
|-----------|-------------|
| `SnapshotDashboard` | Contenedor principal con tabs |
| `ExecutionList` | Lista de ejecuciones con filtros |
| `ExecutionCard` | Card de ejecución en curso (con progreso) |
| `ExecutionDetail` | Vista detallada con logs |
| `ConfigList` | Lista de configuraciones |
| `ConfigCard` | Card de una configuración |
| `ConfigForm` | Formulario crear/editar config |
| `ServerSelector` | Combobox para seleccionar servidor Netcup |
| `CronBuilder` | Builder visual de expresión cron |
| `StatusBadge` | Badge coloreado según estado |
| `RealtimeIndicator` | Indicador de conexión Realtime |
| `LogViewer` | Visor de logs con colores por nivel |

## Estados de Ejecución y Colores

| Estado | Color | Icono | Descripción |
|--------|-------|-------|-------------|
| `PENDING` | Gray | ⏳ | Pendiente de inicio |
| `VALIDATING` | Blue | 🔍 | Validando pre-condiciones |
| `SHUTTING_DOWN` | Orange | ⏬ | Apagando servidor |
| `CREATING_SNAPSHOT` | Blue | 📸 | Creando snapshot |
| `WAITING_TASK` | Blue | ⏱️ | Esperando tarea de Netcup |
| `STARTING_UP` | Orange | ⏫ | Encendiendo servidor |
| `CLEANING_UP` | Blue | 🧹 | Limpiando snapshots antiguos |
| `COMPLETED` | Green | ✅ | Completado exitosamente |
| `FAILED` | Red | ❌ | Falló |
| `CANCELLED` | Gray | 🚫 | Cancelado |

## Responsive Design

### Desktop (≥1024px)
- Sidebar visible permanentemente
- Tabla completa con todas las columnas
- Cards en grid de 1 columna

### Tablet (768px - 1023px)
- Sidebar colapsable (solo iconos)
- Tabla con columnas reducidas
- Cards en grid de 1 columna

### Mobile (<768px)
- Sidebar como drawer (hamburger menu)
- Tabla se convierte en lista de cards
- Formulario full-width
- Botones de acción en bottom sheet

## Manejo de Estado

### React Query
- **Queries**: Datos del servidor (configs, ejecuciones, servidores Netcup)
- **Mutations**: Crear/editar/eliminar configs, toggle enabled
- **Invalidation**: Después de cada mutation exitosa
- **Stale time**: 30 segundos para datos de Netcup, 5 minutos para configs

### Supabase Realtime
- Suscripción a cambios en `snapshot_executions`
- Cuando llega un cambio, invalida la query de React Query correspondiente
- Indicador visual de conexión Realtime activa

### Estado Local
- Filtros de la tabla (useState)
- Estado del formulario (react-hook-form)
- Tab activo (useState)
