# Pasar los datos de PRO VENTAS GC a PANEL PROVENTAS

La app anterior (pro-ventas-gc) y la nueva usan **proyectos de Supabase distintos** y tablas distintas, así que no basta con cambiar la conexión: hay que copiar los datos y repartirlos en las tablas nuevas. El script `supabase/migracion/desde_pro_ventas_gc.sql` hace ese reparto.

## Cómo saber cuál proyecto es cuál
- **Anterior:** en Table Editor tiene `clients`, `products`, `providers`, `subscriptions` y `subscription_renewals`. Es el que usa el proyecto **pro-ventas-gc** en Vercel (Settings → Environment Variables → `VITE_SUPABASE_URL`).
- **Nuevo:** tiene `clientes`, `plataformas`, `productos` y `suscripciones`.

## Pasos
1. **Copia de seguridad de los dos proyectos** (Database → Backups, o exporta cada tabla a CSV).
2. **Proyecto nuevo → SQL Editor:** ejecuta, en este orden, las migraciones que aún no tenga:
   - `supabase/migrations/20261219000000_cuentas_y_credenciales.sql`
   - `supabase/migrations/20261219000100_correcciones_acceso_y_ventas.sql`
3. **Proyecto anterior → Table Editor:** abre cada tabla y usa **Export → Export table as CSV**:
   `subscriptions`, `subscription_renewals`, `clients`, `products`, `providers`.
4. **Proyecto nuevo → Table Editor → New table → Import data from CSV:** importa cada archivo como una tabla nueva con estos nombres exactos (deja las columnas como vienen; sirven como texto):

   | CSV de la app anterior | Nombre de la tabla en el proyecto nuevo |
   |---|---|
   | subscriptions | `antes_subscriptions` |
   | subscription_renewals | `antes_subscription_renewals` |
   | clients | `antes_clients` |
   | products | `antes_products` |
   | providers | `antes_providers` |

   Solo `antes_subscriptions` es obligatoria. El SQL Editor las lee aunque tengan RLS.
5. **Proyecto nuevo → SQL Editor:** pega todo `supabase/migracion/desde_pro_ventas_gc.sql` y ejecútalo. Si algo falla, no se guarda nada. Al final muestra un resumen.
6. **Revisa el resumen** contra la app anterior: cantidad de ventas, clientes e ingresos. Si «Montos en USDT sin tipo de cambio» no es 0, esas ventas quedaron con el número en USDT: corrígelas a mano.
7. **Borra las tablas `antes_*`** del proyecto nuevo y los CSV de tu computadora: `antes_subscriptions` tiene las contraseñas sin cifrar.
8. **Usuarios:** los inicios de sesión no se copian. Créalos en Authentication → Users del proyecto nuevo y actívalos:
   ```sql
   update public.perfiles set rol = 'admin', activo = true
   where id = (select id from auth.users where email = 'TU-CORREO');
   ```

## Qué hace el script con cada dato
- **Plataformas:** una por cada servicio distinto, sin duplicar por mayúsculas (Netflix y netflix son la misma). Les agrega los datos de acceso que usan sus cuentas (perfil, PIN, enlace, usuario).
- **Cuentas:** las ventas con la misma plataforma y el mismo correo o usuario quedan como **una cuenta**, con sus perfiles. Toma el dato más reciente de cada campo. Contraseñas y PIN quedan cifrados.
- **Ventas:** cada periodo vendido es una venta. Si hay historial de renovaciones, cada renovación es una venta enlazada a la anterior, con su precio de ese momento. Las ventas archivadas pasan con la nota «Archivada en la app anterior».
- **Dinero:** montos en USDT se pasan a soles con el tipo de cambio guardado.
- **No se pasan:** plantillas de WhatsApp ni usuarios de inicio de sesión.
- **Solo una vez:** si el proyecto nuevo ya tiene ventas o cuentas, el script se detiene sin cambiar nada.
