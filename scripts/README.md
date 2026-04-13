# Scripts de Utilidad

## migrate-passwords.ts

Script para migrar contraseñas de base de datos desde formato base64 a encriptación AES-256-GCM.

### Uso

```bash
# Asegúrate de tener ENCRYPTION_SECRET definido en .env
npm run ts-node scripts/migrate-passwords.ts
```

### Qué hace

1. Lee todos los servidores de base de datos activos
2. Detecta si las contraseñas ya están encriptadas (formato `iv:encrypted:tag`)
3. Para contraseñas no encriptadas:
   - Si están en base64, las decodifica primero
   - Las encripta usando AES-256-GCM
   - Actualiza el registro en la base de datos
4. Muestra un resumen de la migración

### Requisitos

- Variable de entorno `ENCRYPTION_SECRET` configurada
- Base de datos accesible
- Permisos de escritura en la tabla `database_servers`

### Seguridad

- El script es idempotente: puede ejecutarse múltiples veces sin problemas
- Detecta automáticamente contraseñas ya encriptadas y las omite
- Usa el mismo algoritmo de encriptación que `EncryptionService`
