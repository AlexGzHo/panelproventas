-- =====================================================================
-- PANEL PROVENTAS — Comprobación antes de instalarlo en un proyecto que ya
-- tiene la app anterior. Solo lee; no cambia nada.
--
-- Si devuelve filas, NO apliques las migraciones todavía: cada fila es un
-- nombre que ya existe y chocaría con PANEL PROVENTAS.
-- =====================================================================
select 'Ya existe la tabla o vista public.' || n as choque
from unnest(array[
  'perfiles', 'plataformas', 'productos', 'clientes', 'suscripciones',
  'proveedores', 'cuentas', 'cuenta_perfiles', 'credenciales_lecturas',
  'v_suscripciones', 'v_ingresos_mensuales', 'v_ingresos_plataforma_mes'
]) n
where to_regclass('public.' || n) is not null
union all
select 'Ya existe el esquema privado'
where exists (select 1 from pg_namespace where nspname = 'privado')
union all
select 'Ya existe la función public.' || p.proname
from pg_proc p join pg_namespace s on s.oid = p.pronamespace
where s.nspname = 'public'
  and p.proname in ('crear_cuenta', 'cambiar_contrasena_cuenta', 'cambiar_pin_perfil', 'ver_credenciales')
union all
select 'Hay un trigger propio en auth.users: ' || tgname
from pg_trigger
where tgrelid = 'auth.users'::regclass and not tgisinternal;
