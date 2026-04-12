# Supabase Realtime - Configuración y Uso

## Descripción

Este documento describe la configuración de Supabase Realtime para las tablas de monitoreo del sistema ADN Servers Manager.

## Tablas con Realtime Habilitado

Las siguientes tablas tienen habilitado Supabase Realtime para actualizaciones en tiempo real:

- **inventory_cycles** - Ciclos de inventario diarios
- **backup_logs** - Logs de backups de bases de datos
- **health_logs** - Logs de health checks de bases de datos
- **alerts** - Alertas del sistema

## Configuración en Supabase

### 1. Habilitar Realtime

Las tablas están agregadas a la publicación `supabase_realtime`:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_cycles;
ALTER PUBLICATION supabase_realtime ADD TABLE backup_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE health_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE alerts;
```

### 2. Row Level Security (RLS)

Todas las tablas tienen RLS habilitado con políticas que permiten lectura a usuarios autenticados:

```sql
-- Ejemplo para inventory_cycles
ALTER TABLE inventory_cycles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated users to read inventory_cycles"
ON inventory_cycles FOR SELECT
TO authenticated
USING (true);
```

### 3. Verificación

Para verificar la configuración en Supabase:

```sql
-- Verificar tablas en publicación
SELECT schemaname, tablename 
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime';

-- Verificar RLS
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('inventory_cycles', 'backup_logs', 'health_logs', 'alerts');
```

## Uso en Frontend

### Instalación

```bash
npm install @supabase/supabase-js
```

### Configuración del Cliente

```typescript
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

### Suscribirse a Cambios

#### Inventory Cycles

```typescript
const inventoryChannel = supabase
  .channel('inventory-changes')
  .on('postgres_changes', {
    event: '*', // INSERT, UPDATE, DELETE
    schema: 'public',
    table: 'inventory_cycles'
  }, (payload) => {
    console.log('Inventory change:', payload);
    // Actualizar UI con payload.new o payload.old
  })
  .subscribe();
```

#### Backup Logs

```typescript
const backupChannel = supabase
  .channel('backup-changes')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'backup_logs'
  }, (payload) => {
    console.log('New backup log:', payload.new);
    // Notificar al usuario sobre nuevo backup
  })
  .subscribe();
```

#### Health Logs

```typescript
const healthChannel = supabase
  .channel('health-changes')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'health_logs',
    filter: 'status=eq.critical' // Filtrar solo críticos
  }, (payload) => {
    console.log('Critical health issue:', payload.new);
    // Mostrar alerta urgente
  })
  .subscribe();
```

#### Alerts

```typescript
const alertsChannel = supabase
  .channel('alerts-changes')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'alerts'
  }, (payload) => {
    console.log('Alert change:', payload);
    // Actualizar panel de alertas
  })
  .subscribe();
```

### Desuscribirse

```typescript
// Desuscribirse de un canal específico
supabase.removeChannel(inventoryChannel);

// O desuscribirse de todos los canales
supabase.removeAllChannels();
```

## Ejemplos de Uso en React

### Hook Personalizado

```typescript
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useRealtimeInventory() {
  const [inventories, setInventories] = useState([]);

  useEffect(() => {
    // Cargar datos iniciales
    const fetchInventories = async () => {
      const { data } = await supabase
        .from('inventory_cycles')
        .select('*')
        .order('inventory_date', { ascending: false })
        .limit(10);
      
      setInventories(data || []);
    };

    fetchInventories();

    // Suscribirse a cambios
    const channel = supabase
      .channel('inventory-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'inventory_cycles'
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setInventories(prev => [payload.new, ...prev]);
        } else if (payload.eventType === 'UPDATE') {
          setInventories(prev => 
            prev.map(inv => inv.id === payload.new.id ? payload.new : inv)
          );
        } else if (payload.eventType === 'DELETE') {
          setInventories(prev => 
            prev.filter(inv => inv.id !== payload.old.id)
          );
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return inventories;
}
```

### Componente de Dashboard

```typescript
import { useRealtimeInventory } from '@/hooks/useRealtimeInventory';

export function InventoryDashboard() {
  const inventories = useRealtimeInventory();

  return (
    <div>
      <h2>Latest Inventory Cycles</h2>
      {inventories.map(inventory => (
        <div key={inventory.id}>
          <p>Date: {inventory.inventory_date}</p>
          <p>Status: {inventory.status}</p>
          <p>Databases: {inventory.total_databases}</p>
        </div>
      ))}
    </div>
  );
}
```

## Eventos Disponibles

- `INSERT` - Nuevo registro creado
- `UPDATE` - Registro actualizado
- `DELETE` - Registro eliminado
- `*` - Todos los eventos

## Filtros

Puedes filtrar los cambios usando la propiedad `filter`:

```typescript
.on('postgres_changes', {
  event: 'UPDATE',
  schema: 'public',
  table: 'inventory_cycles',
  filter: 'status=eq.completed' // Solo ciclos completados
}, callback)
```

## Payload Structure

```typescript
{
  commit_timestamp: "2026-04-12T18:00:00Z",
  eventType: "INSERT" | "UPDATE" | "DELETE",
  new: { /* nuevo registro */ },
  old: { /* registro anterior (solo en UPDATE/DELETE) */ },
  schema: "public",
  table: "inventory_cycles"
}
```

## Mejores Prácticas

1. **Limitar suscripciones**: No suscribirse a todas las tablas innecesariamente
2. **Usar filtros**: Filtrar en el servidor para reducir tráfico
3. **Cleanup**: Siempre desuscribirse cuando el componente se desmonta
4. **Manejo de errores**: Implementar retry logic para reconexiones
5. **Optimización**: Usar debounce para actualizaciones frecuentes

## Troubleshooting

### No recibo actualizaciones

1. Verificar que la tabla está en `supabase_realtime` publication
2. Verificar que RLS policies permiten lectura
3. Verificar que el usuario está autenticado
4. Revisar la consola del navegador para errores

### Demasiadas actualizaciones

1. Usar filtros para limitar eventos
2. Implementar debounce en el callback
3. Considerar usar polling para datos menos críticos

## Referencias

- [Supabase Realtime Docs](https://supabase.com/docs/guides/realtime)
- [Supabase JS Client](https://supabase.com/docs/reference/javascript/introduction)
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security)
