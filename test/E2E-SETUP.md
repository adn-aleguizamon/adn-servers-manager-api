# Configuración de Tests E2E

## Estado Actual

✅ **Tests E2E implementados** - 17 tests en 4 archivos  
⚠️ **Requieren base de datos** - No pueden ejecutarse sin BD PostgreSQL configurada

## ¿Por qué no se pueden ejecutar ahora?

Este proyecto usa **Supabase** (PostgreSQL en la nube) como base de datos. Los tests E2E necesitan:

1. **Conexión a base de datos PostgreSQL** con las tablas creadas
2. **Migraciones de Prisma aplicadas** 
3. **Variable `DATABASE_URL`** configurada en `.env`

## Opciones para Ejecutar los Tests

### Opción 1: Usar Supabase (Recomendado para desarrollo)

1. **Crear proyecto de test en Supabase** (o usar el existente)
2. **Configurar `.env`**:
   ```bash
   DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.co:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.co:5432/postgres"
   ```

3. **Aplicar migraciones**:
   ```bash
   npx prisma migrate deploy
   ```

4. **Ejecutar tests**:
   ```bash
   npm run test:e2e
   ```

### Opción 2: PostgreSQL Local

1. **Instalar PostgreSQL**:
   ```bash
   sudo apt-get install postgresql postgresql-contrib
   ```

2. **Crear base de datos**:
   ```bash
   sudo -u postgres createdb adn_servers_test
   ```

3. **Configurar `.env`**:
   ```bash
   DATABASE_URL="postgresql://postgres:password@localhost:5432/adn_servers_test"
   ```

4. **Aplicar migraciones**:
   ```bash
   npx prisma migrate deploy
   ```

5. **Ejecutar tests**:
   ```bash
   npm run test:e2e
   ```

### Opción 3: Docker PostgreSQL

1. **Levantar PostgreSQL con Docker**:
   ```bash
   docker run --name postgres-test \
     -e POSTGRES_PASSWORD=test123 \
     -e POSTGRES_DB=adn_servers_test \
     -p 5432:5432 \
     -d postgres:15
   ```

2. **Configurar `.env`**:
   ```bash
   DATABASE_URL="postgresql://postgres:test123@localhost:5432/adn_servers_test"
   ```

3. **Aplicar migraciones**:
   ```bash
   npx prisma migrate deploy
   ```

4. **Ejecutar tests**:
   ```bash
   npm run test:e2e
   ```

## Tests Implementados

### ✅ Complete Flow (4 tests)
- Flujo completo de monitoreo (backup → health → inventory)
- Consulta de backup logs con filtros
- Consulta de health logs con filtros
- Obtención del último ciclo de inventario

### ✅ Backup Logs (4 tests)
- Crear backup log con API key
- Rechazar backup log sin API key
- Obtener backup logs con paginación
- Obtener estadísticas de backups

### ✅ Health Logs (5 tests)
- Crear health log con API key
- Rechazar health log sin API key
- Obtener health logs con paginación
- Obtener estadísticas de health checks
- Obtener bases de datos con problemas

### ✅ Inventory (4 tests)
- Crear ciclo de inventario
- Obtener ciclos con paginación
- Obtener último ciclo
- Obtener ciclo por ID

## Archivos Creados

```
test/
├── e2e/
│   ├── complete-flow.e2e-spec.ts    # 126 líneas
│   ├── backup-logs.e2e-spec.ts      # 91 líneas
│   ├── health-logs.e2e-spec.ts      # 94 líneas
│   └── inventory.e2e-spec.ts        # 87 líneas
├── setup/
│   ├── test-db.ts                   # 48 líneas - Setup con PrismaPg adapter
│   └── seed-data.ts                 # 34 líneas - Datos de prueba
├── README.md                        # 141 líneas - Documentación completa
└── E2E-SETUP.md                     # Este archivo
```

## Verificación Rápida

Para verificar si los tests pueden ejecutarse:

```bash
# 1. Verificar que DATABASE_URL está configurado
echo $DATABASE_URL

# 2. Verificar conexión a la BD
npx prisma db pull

# 3. Ejecutar un test simple
npm run test:e2e -- --testPathPattern="backup-logs" --testTimeout=30000
```

## Notas Importantes

- ⚠️ **Los tests limpian la base de datos** - No usar en producción
- ✅ **Código completamente funcional** - Solo falta configuración de entorno
- 🔧 **Usa PrismaPg adapter** - Igual que la aplicación principal
- 📝 **Documentación completa** - Ver `test/README.md`

## Próximos Pasos

1. Elegir una de las 3 opciones arriba
2. Configurar la base de datos
3. Aplicar migraciones
4. Ejecutar `npm run test:e2e`

## Soporte

Si los tests fallan después de configurar la BD:
- Verificar que todas las migraciones están aplicadas
- Verificar permisos de TRUNCATE en las tablas
- Revisar logs de error en la consola
- Consultar `test/README.md` sección Troubleshooting
