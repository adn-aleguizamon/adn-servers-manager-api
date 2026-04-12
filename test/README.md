# E2E Tests

## Descripción

Tests de integración end-to-end para validar el flujo completo del sistema ADN Servers Manager.

## Estructura

```
test/
├── e2e/
│   ├── complete-flow.e2e-spec.ts    # Test de flujo completo
│   ├── backup-logs.e2e-spec.ts      # Tests de backup logs
│   ├── health-logs.e2e-spec.ts      # Tests de health logs
│   └── inventory.e2e-spec.ts        # Tests de inventory cycles
└── setup/
    ├── test-db.ts                   # Configuración de base de datos de test
    └── seed-data.ts                 # Datos de prueba
```

## Tests Implementados

### Complete Flow (complete-flow.e2e-spec.ts)
- Flujo completo de monitoreo (backup → health → inventory)
- Consulta de backup logs con filtros
- Consulta de health logs con filtros
- Obtención del último ciclo de inventario

### Backup Logs (backup-logs.e2e-spec.ts)
- Crear backup log con API key
- Rechazar backup log sin API key
- Obtener backup logs con paginación
- Obtener estadísticas de backups

### Health Logs (health-logs.e2e-spec.ts)
- Crear health log con API key
- Rechazar health log sin API key
- Obtener health logs con paginación
- Obtener estadísticas de health checks
- Obtener bases de datos con problemas

### Inventory (inventory.e2e-spec.ts)
- Crear ciclo de inventario
- Obtener ciclos con paginación
- Obtener último ciclo
- Obtener ciclo por ID

## Configuración

### Requisitos Previos

**IMPORTANTE**: Los tests E2E requieren una base de datos PostgreSQL con las migraciones aplicadas.

1. **Crear base de datos de test** (si no existe):
```bash
createdb adn_servers_test
```

2. **Aplicar migraciones**:
```bash
# Asegurarse de que DATABASE_URL apunta a la BD de test
export DATABASE_URL="postgresql://user:password@localhost:5432/adn_servers_test"
npx prisma migrate deploy
```

### Variables de Entorno

```bash
# Base de datos de test
DATABASE_URL="postgresql://user:password@localhost:5432/adn_servers_test"
```

### Ejecutar Tests

```bash
# Todos los tests E2E
npm run test:e2e

# Tests específicos
npm run test:e2e -- complete-flow
npm run test:e2e -- backup-logs
npm run test:e2e -- health-logs
npm run test:e2e -- inventory
```

## Utilidades

### setupTestDatabase()
Limpia todas las tablas de la base de datos de test y retorna una instancia de PrismaClient.

### cleanupTestDatabase(prisma)
Limpia la base de datos y desconecta el cliente Prisma.

### seedTestData(prisma)
Crea datos de prueba básicos (servidor y base de datos de test).

## Notas

- Los tests usan la base de datos configurada en `TEST_DATABASE_URL` o `DATABASE_URL`
- Cada test suite limpia la base de datos antes de ejecutarse
- Los tests esperan que las migraciones de Prisma estén aplicadas
- Se requiere que `@nestjs/event-emitter` esté instalado para que los tests funcionen

## Troubleshooting

### Error: relation "alerts" does not exist

Las migraciones de Prisma no están aplicadas. Ejecutar:
```bash
npx prisma migrate deploy
```

### Error: Cannot find module '@nestjs/event-emitter'

Instalar la dependencia:
```bash
npm install
```

### Tests fallan por timeout

Aumentar el timeout en jest-e2e.json:
```json
{
  "testTimeout": 30000
}
```

### Base de datos no se limpia

Verificar que las tablas existen y que el usuario tiene permisos TRUNCATE.

### Tests E2E no pueden ejecutarse

**Causa**: Los tests E2E requieren:
1. Base de datos PostgreSQL funcionando
2. Migraciones de Prisma aplicadas
3. Todas las dependencias instaladas (`npm install`)

**Solución**: Seguir los pasos en "Requisitos Previos" arriba.
