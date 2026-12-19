# Conectar PANEL PROVENTAS con los datos de PRO VENTAS GC

Hay dos maneras. La **A** es la recomendada si quieres conservar el proyecto de Supabase que ya usas.

## Manera A: en el mismo proyecto de la app anterior (recomendada)

Las tablas nuevas tienen nombres en español y conviven con las de la app anterior (en inglés) sin tocarlas. La app anterior sigue funcionando igual hasta que cambies Vercel. El script lee directo de `subscriptions`, `subscription_renewals`, `clients`, `products` y `providers`: no hace falta exportar CSV.

1. **Copia de seguridad** del proyecto (Database → Backups).
2. **SQL Editor → comprobación:** ejecuta `supabase/migracion/comprobar_proyecto.sql`. Solo lee. **Debe salir vacío.** Si sale alguna fila, detente: ese nombre ya existe y chocaría.
3. **SQL Editor → migraciones**, una por una y en este orden:
   - `supabase/migrations/20261111000000_init_proventas.sql`
   - `supabase/migrations/20261219000000_cuentas_y_credenciales.sql`
   - `supabase/migrations/20261219000100_correcciones_acceso_y_ventas.sql`

   No ejecutes `supabase/seed.sql` aquí: trae productos y precios de ejemplo; las plataformas salen de tus ventas.
4. **SQL Editor → datos:** pega todo `supabase/migracion/desde_pro_ventas_gc.sql` y ejecútalo. Si algo falla, no se guarda nada. Al final muestra un resumen.
5. **Revisa el resumen** contra la app anterior: cantidad de ventas, clientes e ingresos.
6. **Activa tus usuarios.** El script crea un perfil inactivo para cada usuario que ya existe. Actívalos con su correo:
   ```sql
   update public.perfiles set rol = 'admin', activo = true
   where id in (select id from auth.users where email in ('CORREO-1', 'CORREO-2'));
   ```
7. **En tu computadora**, en `.env.local` de panelproventas pon la URL y la clave pública (anon) de **este** proyecto (Project Settings → API) y prueba con `pnpm dev`.
8. **Cuando todo esté bien**, en Vercel conecta panelproventas con esas mismas variables. Las tablas de la app anterior se quedan como respaldo; bórralas solo cuando lo decidas.

## Manera B: en un proyecto nuevo y vacío

1. Copia de seguridad de los dos proyectos.
2. En el proyecto nuevo, aplica las 3 migraciones (y, si quieres el catálogo de ejemplo, `supabase/seed.sql`).
3. En el proyecto anterior, exporta a CSV (Table Editor → Export) `subscriptions`, `subscription_renewals`, `clients`, `products` y `providers`.
4. En el proyecto nuevo, Table Editor → New table → Import data from CSV, con los nombres `antes_subscriptions`, `antes_subscription_renewals`, `antes_clients`, `antes_products` y `antes_providers`. Solo `antes_subscriptions` es obligatoria.
5. Ejecuta `supabase/migracion/desde_pro_ventas_gc.sql` y revisa el resumen.
6. Borra las tablas `antes_*` y los CSV: tienen contraseñas sin cifrar.
7. Crea tus usuarios en Authentication → Users y actívalos como en el paso 6 de la manera A.

## Qué hace el script con cada dato
- **Plataformas:** una por cada servicio distinto, sin duplicar por mayúsculas (Netflix y netflix son la misma). Les agrega los datos de acceso que usan sus cuentas (perfil, PIN, enlace, usuario).
- **Cuentas:** las ventas con la misma plataforma y el mismo correo o usuario quedan como **una cuenta**, con sus perfiles. Toma el dato más reciente de cada campo. Contraseñas y PIN quedan cifrados.
- **Ventas:** cada periodo vendido es una venta. Si hay historial de renovaciones, cada renovación es una venta enlazada a la anterior, con su precio de ese momento. Las ventas archivadas pasan con la nota «Archivada en la app anterior».
- **Dinero:** montos en USDT se pasan a soles con el tipo de cambio guardado.
- **No se pasan:** plantillas de WhatsApp.
- **Solo una vez:** si ya hay ventas o cuentas en las tablas nuevas, el script se detiene sin cambiar nada.
- **No toca** las tablas de la app anterior.
