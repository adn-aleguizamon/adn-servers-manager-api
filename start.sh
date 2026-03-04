#!/bin/bash
set -e

echo "🔄 Aplicando migraciones de Prisma..."
npx prisma migrate deploy

echo "✅ Migraciones aplicadas exitosamente"
echo "🚀 Iniciando aplicación..."
node dist/main
