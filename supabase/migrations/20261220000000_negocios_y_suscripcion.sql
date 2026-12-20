-- =====================================================================
-- PANEL PROVENTAS — Fase 1: varios negocios, suscripción y admin aparte
--
-- Decisiones (aprobadas por la dueña de la plataforma el 2026-12-20):
--   * El panel es un servicio para vendedores independientes. Cada
--     vendedor tiene su NEGOCIO, con su propio catálogo, costos, precios,
--     cuentas, proveedores y clientes. Ningún negocio ve los datos de otro.
--   * Las plataformas pueden ser COMUNES (las publica la admin, con logo,
--     y todos las ven) o PROPIAS de un negocio.
--   * La admin de la plataforma no pertenece a ningún negocio. Ve el
--     listado de negocios, su estado y sus pagos, pero no sus clientes,
--     cuentas, contraseñas ni PIN.
--   * Suscripción: precio mensual editable (S/ 30), prueba gratis de
--     7 días o 10 ventas (lo que ocurra primero). El vendedor sube su
--     comprobante y la admin lo aprueba: suma 30 días desde su vencimiento
--     (o desde hoy si ya venció). Al vencer: 7 días de solo lectura y
--     luego bloqueo, sin borrar nada.
--   * Los datos que ya existían pasan al negocio «PRO VENTAS GC», que no
--     paga (exento).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Configuración general de la plataforma (una sola fila)
-- ---------------------------------------------------------------------
create table public.configuracion (
  id                  smallint primary key default 1 check (id = 1),
  nombre_plataforma   text not null default 'PRO VENTAS GC',
  precio_mensual      numeric(10,2) not null default 30 check (precio_mensual >= 0),
  dias_por_pago       smallint not null default 30 check (dias_por_pago between 1 and 366),
  dias_prueba         smallint not null default 7 check (dias_prueba between 0 and 90),
  ventas_prueba       smallint not null default 10 check (ventas_prueba between 0 and 1000),
  dias_solo_lectura   smallint not null default 7 check (dias_solo_lectura between 0 and 90),
  dias_aviso_pago     smallint not null default 3 check (dias_aviso_pago between 0 and 30),
  datos_pago          text not null default '',   -- cómo pagarte: Yape, Plin, cuenta…
  telegram_bot        text,                       -- usuario del bot, sin @ (fase 3)
  actualizado_en      timestamptz not null default now()
);

insert into public.configuracion (id) values (1);

-- ---------------------------------------------------------------------
-- 2. Negocios
-- ---------------------------------------------------------------------
create table public.negocios (
  id                 bigint generated always as identity primary key,
  nombre             text not null check (length(trim(nombre)) > 0),
  dueno_id           uuid references auth.users (id) on delete set null,
  prueba_hasta       date not null default ((now() at time zone 'America/Lima')::date + 7),
  pagado_hasta       date,                       -- null: nunca pagó (está en prueba)
  exento             boolean not null default false,   -- no paga (negocio de la dueña)
  suspendido         boolean not null default false,
  suspendido_motivo  text,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);

create index negocios_dueno_idx on public.negocios (dueno_id);

create trigger negocios_actualizado
  before update on public.negocios
  for each row execute function privado.marcar_actualizado();

-- Cada usuario pertenece a un negocio (o a ninguno, si es admin)
alter table public.perfiles
  add column negocio_id bigint references public.negocios (id) on delete set null;

create index perfiles_negocio_idx on public.perfiles (negocio_id);

-- Roles: admin (dueña de la plataforma) o vendedor
alter table public.perfiles drop constraint if exists perfiles_rol_check;
update public.perfiles set rol = 'vendedor' where rol = 'operador';
alter table public.perfiles alter column rol set default 'vendedor';
alter table public.perfiles
  add constraint perfiles_rol_check check (rol in ('admin', 'vendedor'));

-- ---------------------------------------------------------------------
-- 3. Funciones de acceso
-- ---------------------------------------------------------------------

-- Negocio de quien llama (null si es admin o no tiene perfil activo)
create or replace function privado.mi_negocio()
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select negocio_id from public.perfiles
  where id = (select auth.uid()) and activo;
$$;

-- Estado de la suscripción de un negocio en una fecha
create or replace function privado.estado_negocio(
  p_suspendido boolean, p_exento boolean,
  p_prueba_hasta date, p_pagado_hasta date
)
returns text
language sql stable
set search_path = ''
as $$
  select case
    when p_suspendido then 'suspendido'
    when p_exento     then 'activo'
    when hoy <= vence and p_pagado_hasta is null           then 'prueba'
    when hoy <= vence and vence - hoy <= c.dias_aviso_pago then 'por_vencer'
    when hoy <= vence                                       then 'activo'
    when hoy <= vence + c.dias_solo_lectura                 then 'solo_lectura'
    else 'bloqueado'
  end
  from (select (now() at time zone 'America/Lima')::date as hoy,
               coalesce(p_pagado_hasta, p_prueba_hasta) as vence) d
  cross join public.configuracion c;
$$;

create or replace function privado.estado_de(p_negocio bigint)
returns text
language sql stable security definer
set search_path = ''
as $$
  select privado.estado_negocio(n.suspendido, n.exento, n.prueba_hasta, n.pagado_hasta)
  from public.negocios n where n.id = p_negocio;
$$;

-- ¿Puede ver sus datos? (todo menos bloqueado o suspendido)
create or replace function privado.puede_leer()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    privado.estado_de(privado.mi_negocio()) in ('prueba', 'activo', 'por_vencer', 'solo_lectura'),
    false);
$$;

-- ¿Puede crear o cambiar datos? (prueba o suscripción vigente)
create or replace function privado.puede_escribir()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    privado.estado_de(privado.mi_negocio()) in ('prueba', 'activo', 'por_vencer'),
    false);
$$;

-- Ya no hay "miembros" sueltos: es miembro quien tiene un negocio activo
create or replace function privado.es_miembro()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.mi_negocio() is not null;
$$;

-- ¿Es dueño del negocio en el que está?
create or replace function privado.es_dueno()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.negocios n
    where n.id = privado.mi_negocio() and n.dueno_id = (select auth.uid())
  );
$$;

revoke all on function privado.mi_negocio(), privado.estado_de(bigint),
  privado.puede_leer(), privado.puede_escribir(), privado.es_dueno()
  from public, anon;
grant execute on function privado.mi_negocio(), privado.estado_de(bigint),
  privado.puede_leer(), privado.puede_escribir(), privado.es_dueno(),
  privado.estado_negocio(boolean, boolean, date, date)
  to authenticated;

-- ---------------------------------------------------------------------
-- 4. negocio_id en todas las tablas del vendedor
-- ---------------------------------------------------------------------
alter table public.plataformas
  add column negocio_id bigint references public.negocios (id) on delete cascade,   -- null = común
  add column logo_url   text;

alter table public.productos             add column negocio_id bigint references public.negocios (id) on delete cascade;
alter table public.clientes              add column negocio_id bigint references public.negocios (id) on delete cascade;
alter table public.suscripciones         add column negocio_id bigint references public.negocios (id) on delete cascade;
alter table public.proveedores           add column negocio_id bigint references public.negocios (id) on delete cascade;
alter table public.cuentas               add column negocio_id bigint references public.negocios (id) on delete cascade;
alter table public.cuenta_perfiles       add column negocio_id bigint references public.negocios (id) on delete cascade;
alter table public.credenciales_lecturas add column negocio_id bigint references public.negocios (id) on delete cascade;

-- ---------------------------------------------------------------------
-- 5. Datos existentes → negocio «PRO VENTAS GC»
-- ---------------------------------------------------------------------
do $$
declare
  v_negocio bigint;
  v_dueno   uuid;
begin
  if not exists (select 1 from public.perfiles)
     and not exists (select 1 from public.clientes)
     and not exists (select 1 from public.suscripciones) then
    return;   -- base nueva: no hay nada que mover
  end if;

  -- Dueño: el admin más antiguo; si no hay, el perfil más antiguo
  select id into v_dueno from public.perfiles
   order by (rol = 'admin') desc, creado_en limit 1;

  insert into public.negocios (nombre, dueno_id, exento, prueba_hasta)
  values ('PRO VENTAS GC', v_dueno, true, (now() at time zone 'America/Lima')::date)
  returning id into v_negocio;

  update public.perfiles              set negocio_id = v_negocio, rol = 'vendedor';
  update public.productos             set negocio_id = v_negocio;
  update public.clientes              set negocio_id = v_negocio;
  update public.suscripciones         set negocio_id = v_negocio;
  update public.proveedores           set negocio_id = v_negocio;
  update public.cuentas               set negocio_id = v_negocio;
  update public.cuenta_perfiles       set negocio_id = v_negocio;
  update public.credenciales_lecturas set negocio_id = v_negocio;
  -- Las plataformas que ya existen (Netflix, ChatGPT…) pasan a ser comunes
end;
$$;

-- Desde ahora negocio_id es obligatorio (menos en plataformas comunes)
alter table public.productos             alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.clientes              alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.suscripciones         alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.proveedores           alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.cuentas               alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.cuenta_perfiles       alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.credenciales_lecturas alter column negocio_id set not null, alter column negocio_id set default privado.mi_negocio();
alter table public.plataformas           alter column negocio_id set default privado.mi_negocio();

create index productos_negocio_idx      on public.productos (negocio_id);
create index clientes_negocio_idx       on public.clientes (negocio_id);
create index suscripciones_negocio_idx  on public.suscripciones (negocio_id, fecha_venta desc);
create index proveedores_negocio_idx    on public.proveedores (negocio_id);
create index cuentas_negocio_idx        on public.cuentas (negocio_id);
create index cuenta_perfiles_negocio_idx on public.cuenta_perfiles (negocio_id);
create index credenciales_lecturas_negocio_idx on public.credenciales_lecturas (negocio_id, leido_en desc);
create index plataformas_negocio_idx    on public.plataformas (negocio_id);

-- Nombres únicos dentro de cada negocio, no en toda la plataforma
alter table public.plataformas drop constraint if exists plataformas_nombre_key;
create unique index plataformas_nombre_unico
  on public.plataformas (coalesce(negocio_id, 0), lower(trim(nombre)));

alter table public.productos drop constraint if exists productos_plataforma_id_nombre_key;
alter table public.productos
  add constraint productos_negocio_plataforma_nombre_key unique (negocio_id, plataforma_id, nombre);

drop index if exists public.proveedores_nombre_unico;
create unique index proveedores_nombre_unico on public.proveedores (negocio_id, lower(trim(nombre)));

-- ---------------------------------------------------------------------
-- 6. Nada puede apuntar a datos de otro negocio
--    (las llaves foráneas no miran RLS, así que se valida aquí)
-- ---------------------------------------------------------------------
create or replace function privado.validar_negocio()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if tg_table_name = 'plataformas' then
    -- una plataforma propia no puede llamarse igual que una común
    if new.negocio_id is not null and exists (
      select 1 from public.plataformas p
      where p.negocio_id is null and lower(trim(p.nombre)) = lower(trim(new.nombre))
    ) then
      raise exception 'Ya existe la plataforma común «%». Úsala en vez de crear otra.', new.nombre
        using errcode = '23505';
    end if;

  elsif tg_table_name = 'productos' then
    select (negocio_id is null or negocio_id = new.negocio_id) into v_ok
      from public.plataformas where id = new.plataforma_id;
    if not coalesce(v_ok, false) then
      raise exception 'La plataforma no es de este negocio' using errcode = '42501';
    end if;

  elsif tg_table_name = 'cuentas' then
    select (negocio_id is null or negocio_id = new.negocio_id) into v_ok
      from public.plataformas where id = new.plataforma_id;
    if not coalesce(v_ok, false) then
      raise exception 'La plataforma no es de este negocio' using errcode = '42501';
    end if;
    if new.proveedor_id is not null and not exists (
      select 1 from public.proveedores where id = new.proveedor_id and negocio_id = new.negocio_id
    ) then
      raise exception 'El proveedor no es de este negocio' using errcode = '42501';
    end if;

  elsif tg_table_name = 'cuenta_perfiles' then
    -- el perfil toma siempre el negocio de su cuenta
    select negocio_id into new.negocio_id from public.cuentas where id = new.cuenta_id;

  elsif tg_table_name = 'credenciales_lecturas' then
    select negocio_id into new.negocio_id from public.cuentas where id = new.cuenta_id;

  elsif tg_table_name = 'suscripciones' then
    if not exists (select 1 from public.clientes where id = new.cliente_id and negocio_id = new.negocio_id)
       or not exists (select 1 from public.productos where id = new.producto_id and negocio_id = new.negocio_id)
       or (new.cuenta_id is not null and not exists (
             select 1 from public.cuentas where id = new.cuenta_id and negocio_id = new.negocio_id))
       or (new.renovacion_de is not null and not exists (
             select 1 from public.suscripciones where id = new.renovacion_de and negocio_id = new.negocio_id))
    then
      raise exception 'La venta apunta a datos de otro negocio' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create trigger plataformas_validar_negocio before insert or update on public.plataformas
  for each row execute function privado.validar_negocio();
create trigger productos_validar_negocio before insert or update on public.productos
  for each row execute function privado.validar_negocio();
create trigger cuentas_validar_negocio before insert or update on public.cuentas
  for each row execute function privado.validar_negocio();
create trigger cuenta_perfiles_validar_negocio before insert or update on public.cuenta_perfiles
  for each row execute function privado.validar_negocio();
create trigger credenciales_lecturas_validar_negocio before insert on public.credenciales_lecturas
  for each row execute function privado.validar_negocio();
create trigger suscripciones_validar_negocio before insert or update on public.suscripciones
  for each row execute function privado.validar_negocio();

-- ---------------------------------------------------------------------
-- 7. Prueba gratis: al llegar a N ventas, la prueba termina
-- ---------------------------------------------------------------------
create or replace function privado.contar_ventas_prueba()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  n public.negocios;
  v_max smallint;
begin
  select * into n from public.negocios where id = new.negocio_id;
  if n.exento or n.pagado_hasta is not null then
    return null;
  end if;

  select ventas_prueba into v_max from public.configuracion;
  if (select count(*) from public.suscripciones where negocio_id = new.negocio_id) >= v_max then
    -- La prueba acaba hoy: desde mañana queda en solo lectura hasta que pague
    update public.negocios
       set prueba_hasta = least(prueba_hasta, (now() at time zone 'America/Lima')::date - 1)
     where id = new.negocio_id;
  end if;
  return null;
end;
$$;

create trigger suscripciones_contar_prueba
  after insert on public.suscripciones
  for each row execute function privado.contar_ventas_prueba();

-- ---------------------------------------------------------------------
-- 8. Registro de nuevos vendedores: cada cuenta nueva nace con su negocio
-- ---------------------------------------------------------------------
create or replace function privado.crear_perfil()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_negocio bigint;
  v_nombre  text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''),
                             split_part(new.email, '@', 1));
  v_dias    smallint;
begin
  select dias_prueba into v_dias from public.configuracion;

  insert into public.negocios (nombre, dueno_id, prueba_hasta)
  values (
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'negocio'), ''), 'Negocio de ' || v_nombre),
    new.id,
    (now() at time zone 'America/Lima')::date + coalesce(v_dias, 7)
  )
  returning id into v_negocio;

  insert into public.perfiles (id, nombre, rol, activo, negocio_id)
  values (new.id, v_nombre, 'vendedor', true, v_negocio);
  return new;
end;
$$;

alter table public.perfiles alter column activo set default true;

-- ---------------------------------------------------------------------
-- 9. Pagos de la suscripción
-- ---------------------------------------------------------------------
create table public.pagos (
  id                bigint generated always as identity primary key,
  negocio_id        bigint not null default privado.mi_negocio()
                    references public.negocios (id) on delete cascade,
  monto             numeric(10,2) not null check (monto > 0),
  metodo            text not null default 'yape' check (metodo in ('yape', 'plin', 'transferencia', 'otro')),
  numero_operacion  text not null check (length(trim(numero_operacion)) between 3 and 40),
  comprobante_path  text,                          -- ruta en el bucket «comprobantes»
  estado            text not null default 'pendiente'
                    check (estado in ('pendiente', 'aprobado', 'rechazado')),
  motivo_rechazo    text,
  dias              smallint not null default 30,  -- días que suma al aprobarse
  creado_por        uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en         timestamptz not null default now(),
  revisado_por      uuid references auth.users (id) on delete set null,
  revisado_en       timestamptz
);

create index pagos_negocio_idx on public.pagos (negocio_id, creado_en desc);
create index pagos_pendientes_idx on public.pagos (creado_en) where estado = 'pendiente';
-- Un mismo número de operación no se puede usar dos veces
create unique index pagos_operacion_unica on public.pagos (lower(trim(numero_operacion)))
  where estado <> 'rechazado';

-- Los días que suma un pago salen de la configuración del momento
create or replace function privado.dias_del_pago()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  select dias_por_pago into new.dias from public.configuracion;
  return new;
end;
$$;

create trigger pagos_dias
  before insert on public.pagos
  for each row execute function privado.dias_del_pago();

-- Registro de lo que hace la admin (dar tiempo, aprobar, suspender…)
create table public.admin_acciones (
  id          bigint generated always as identity primary key,
  admin_id    uuid default auth.uid() references auth.users (id) on delete set null,
  negocio_id  bigint references public.negocios (id) on delete cascade,
  accion      text not null,
  detalle     text,
  hecho_en    timestamptz not null default now()
);

create index admin_acciones_negocio_idx on public.admin_acciones (negocio_id, hecho_en desc);

-- ---------------------------------------------------------------------
-- 10. Funciones del vendedor
-- ---------------------------------------------------------------------

-- Todo lo que la pantalla necesita saber de la suscripción de quien llama
create or replace function public.mi_suscripcion()
returns table (
  negocio_id      bigint,
  negocio_nombre  text,
  estado          text,
  vence           date,
  dias_restantes  integer,
  ventas_usadas   integer,
  ventas_prueba   integer,
  precio_mensual  numeric,
  dias_por_pago   integer,
  datos_pago      text,
  puede_escribir  boolean,
  es_dueno        boolean,
  es_admin        boolean,
  pago_pendiente  boolean,
  en_soporte      boolean     -- la admin está mirando este negocio (fase 2)
)
language sql stable security definer
set search_path = ''
as $$
  select
    n.id,
    n.nombre,
    privado.estado_negocio(n.suspendido, n.exento, n.prueba_hasta, n.pagado_hasta),
    case when n.exento then null else coalesce(n.pagado_hasta, n.prueba_hasta) end,
    case when n.exento then null
         else coalesce(n.pagado_hasta, n.prueba_hasta) - (now() at time zone 'America/Lima')::date end,
    (select count(*)::int from public.suscripciones s where s.negocio_id = n.id),
    c.ventas_prueba::int,
    c.precio_mensual,
    c.dias_por_pago::int,
    c.datos_pago,
    privado.estado_negocio(n.suspendido, n.exento, n.prueba_hasta, n.pagado_hasta)
      in ('prueba', 'activo', 'por_vencer'),
    n.dueno_id = (select auth.uid()),
    false,
    exists (select 1 from public.pagos p where p.negocio_id = n.id and p.estado = 'pendiente'),
    false
  from public.perfiles pf
  join public.negocios n on n.id = pf.negocio_id
  cross join public.configuracion c
  where pf.id = (select auth.uid()) and pf.activo
  union all
  select null, null, 'admin', null, null, null, null, null, null, null, false, false, true, false, false
  from public.perfiles pf
  where pf.id = (select auth.uid()) and pf.activo and pf.rol = 'admin' and pf.negocio_id is null;
$$;

-- El dueño puede cambiar el nombre de su negocio
create or replace function public.renombrar_negocio(p_nombre text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.es_dueno() then
    raise exception 'Solo el dueño puede cambiar el nombre del negocio' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_nombre, ''))) = 0 then
    raise exception 'Escribe un nombre';
  end if;
  update public.negocios set nombre = trim(p_nombre) where id = privado.mi_negocio();
end;
$$;

-- ---------------------------------------------------------------------
-- 11. Funciones de la admin
-- ---------------------------------------------------------------------
create or replace function privado.exigir_admin()
returns void
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.es_admin() then
    raise exception 'Solo la admin de la plataforma puede hacer esto' using errcode = '42501';
  end if;
end;
$$;

-- Listado de negocios con su estado. Solo cuenta ventas y clientes:
-- nunca devuelve nombres de clientes, cuentas ni credenciales.
create or replace function public.admin_negocios()
returns table (
  id              bigint,
  nombre          text,
  dueno_correo    text,
  dueno_nombre    text,
  creado_en       timestamptz,
  estado          text,
  vence           date,
  dias_restantes  integer,
  en_prueba       boolean,
  ventas_total    integer,
  ventas_mes      integer,
  clientes_total  integer,
  ultima_venta    date,
  pagos_pendientes integer,
  suspendido      boolean,
  suspendido_motivo text,
  exento          boolean,
  ultimo_ingreso  timestamptz,
  soporte_hasta   timestamptz   -- hasta cuándo el vendedor dio acceso de soporte (fase 2)
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
  select
    n.id, n.nombre, u.email::text, pf.nombre, n.creado_en,
    privado.estado_negocio(n.suspendido, n.exento, n.prueba_hasta, n.pagado_hasta),
    case when n.exento then null else coalesce(n.pagado_hasta, n.prueba_hasta) end,
    case when n.exento then null
         else coalesce(n.pagado_hasta, n.prueba_hasta) - (now() at time zone 'America/Lima')::date end,
    n.pagado_hasta is null and not n.exento,
    (select count(*)::int from public.suscripciones s where s.negocio_id = n.id),
    (select count(*)::int from public.suscripciones s
      where s.negocio_id = n.id and not s.anulada
        and s.fecha_venta >= date_trunc('month', now() at time zone 'America/Lima')::date),
    (select count(*)::int from public.clientes cl where cl.negocio_id = n.id),
    (select max(s.fecha_venta) from public.suscripciones s where s.negocio_id = n.id),
    (select count(*)::int from public.pagos p where p.negocio_id = n.id and p.estado = 'pendiente'),
    n.suspendido, n.suspendido_motivo, n.exento,
    (select max(u2.last_sign_in_at) from auth.users u2
       join public.perfiles p2 on p2.id = u2.id where p2.negocio_id = n.id),
    null::timestamptz
  from public.negocios n
  left join auth.users u     on u.id  = n.dueno_id
  left join public.perfiles pf on pf.id = n.dueno_id
  order by n.creado_en desc;
end;
$$;

-- Dar (o quitar, con días negativos) tiempo de suscripción
create or replace function public.admin_dar_tiempo(p_negocio bigint, p_dias integer, p_nota text default null)
returns date
language plpgsql security definer
set search_path = ''
as $$
declare
  v_hasta date;
begin
  perform privado.exigir_admin();
  if p_dias is null or p_dias = 0 or abs(p_dias) > 366 then
    raise exception 'Indica entre 1 y 366 días';
  end if;

  update public.negocios
     set pagado_hasta = greatest(coalesce(pagado_hasta, prueba_hasta),
                                 (now() at time zone 'America/Lima')::date) + p_dias
   where id = p_negocio
  returning pagado_hasta into v_hasta;

  if not found then
    raise exception 'El negocio no existe';
  end if;

  insert into public.admin_acciones (negocio_id, accion, detalle)
  values (p_negocio, 'dar_tiempo', p_dias || ' días' || coalesce(' · ' || nullif(trim(p_nota), ''), ''));
  return v_hasta;
end;
$$;

create or replace function public.admin_suspender(p_negocio bigint, p_suspender boolean, p_motivo text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update public.negocios
     set suspendido = p_suspender,
         suspendido_motivo = case when p_suspender then nullif(trim(p_motivo), '') end
   where id = p_negocio;
  if not found then
    raise exception 'El negocio no existe';
  end if;
  insert into public.admin_acciones (negocio_id, accion, detalle)
  values (p_negocio, case when p_suspender then 'suspender' else 'reactivar' end, nullif(trim(p_motivo), ''));
end;
$$;

create or replace function public.admin_aprobar_pago(p_pago bigint)
returns date
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pago  public.pagos;
  v_hasta date;
begin
  perform privado.exigir_admin();

  select * into v_pago from public.pagos where id = p_pago for update;
  if not found then
    raise exception 'El pago no existe';
  end if;
  if v_pago.estado <> 'pendiente' then
    raise exception 'Este pago ya fue revisado';
  end if;

  update public.pagos
     set estado = 'aprobado', revisado_por = auth.uid(), revisado_en = now()
   where id = p_pago;

  -- Suma los días desde su vencimiento, o desde hoy si ya venció
  update public.negocios
     set pagado_hasta = greatest(coalesce(pagado_hasta, prueba_hasta),
                                 (now() at time zone 'America/Lima')::date) + v_pago.dias
   where id = v_pago.negocio_id
  returning pagado_hasta into v_hasta;

  insert into public.admin_acciones (negocio_id, accion, detalle)
  values (v_pago.negocio_id, 'aprobar_pago',
          'S/ ' || v_pago.monto || ' · op. ' || v_pago.numero_operacion || ' · ' || v_pago.dias || ' días');
  return v_hasta;
end;
$$;

create or replace function public.admin_rechazar_pago(p_pago bigint, p_motivo text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if length(trim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'Escribe el motivo para que el vendedor sepa qué corregir';
  end if;

  update public.pagos
     set estado = 'rechazado', motivo_rechazo = trim(p_motivo),
         revisado_por = auth.uid(), revisado_en = now()
   where id = p_pago and estado = 'pendiente';
  if not found then
    raise exception 'Este pago ya fue revisado o no existe';
  end if;

  insert into public.admin_acciones (negocio_id, accion, detalle)
  select negocio_id, 'rechazar_pago', trim(p_motivo) from public.pagos where id = p_pago;
end;
$$;

revoke all on function public.mi_suscripcion(), public.renombrar_negocio(text),
  public.admin_negocios(), public.admin_dar_tiempo(bigint, integer, text),
  public.admin_suspender(bigint, boolean, text), public.admin_aprobar_pago(bigint),
  public.admin_rechazar_pago(bigint, text), privado.exigir_admin()
  from public, anon;
grant execute on function public.mi_suscripcion(), public.renombrar_negocio(text),
  public.admin_negocios(), public.admin_dar_tiempo(bigint, integer, text),
  public.admin_suspender(bigint, boolean, text), public.admin_aprobar_pago(bigint),
  public.admin_rechazar_pago(bigint, text), privado.exigir_admin()
  to authenticated;

-- ---------------------------------------------------------------------
-- 12. Cuentas y credenciales: solo dentro del propio negocio
-- ---------------------------------------------------------------------
create or replace function public.crear_cuenta(p jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio      bigint := privado.mi_negocio();
  v_cuenta_id    bigint;
  v_proveedor_id bigint := nullif(p ->> 'proveedor_id', '')::bigint;
  v_nombre_prov  text   := nullif(trim(p ->> 'proveedor_nombre'), '');
  v_perfil       jsonb;
  v_perfil_id    bigint;
begin
  if v_negocio is null or not privado.puede_escribir() then
    raise exception 'No tienes permiso para registrar cuentas' using errcode = '42501';
  end if;

  if v_proveedor_id is not null and not exists (
    select 1 from public.proveedores where id = v_proveedor_id and negocio_id = v_negocio
  ) then
    raise exception 'El proveedor no es de este negocio' using errcode = '42501';
  end if;

  if v_proveedor_id is null and v_nombre_prov is not null then
    select id into v_proveedor_id
      from public.proveedores
     where negocio_id = v_negocio and lower(trim(nombre)) = lower(v_nombre_prov);

    if v_proveedor_id is null then
      insert into public.proveedores (negocio_id, nombre) values (v_negocio, v_nombre_prov)
      returning id into v_proveedor_id;
    end if;
  end if;

  insert into public.cuentas (
    negocio_id, plataforma_id, proveedor_id, correo, usuario, enlace,
    costo, fecha_vencimiento, notas, creado_por
  ) values (
    v_negocio,
    (p ->> 'plataforma_id')::bigint,
    v_proveedor_id,
    nullif(trim(p ->> 'correo'), ''),
    nullif(trim(p ->> 'usuario'), ''),
    nullif(trim(p ->> 'enlace'), ''),
    coalesce(nullif(p ->> 'costo', '')::numeric, 0),
    nullif(p ->> 'fecha_vencimiento', '')::date,
    nullif(trim(p ->> 'notas'), ''),
    auth.uid()
  )
  returning id into v_cuenta_id;

  update public.cuentas
     set contrasena_secreto = privado.fijar_secreto(null, p ->> 'contrasena')
   where id = v_cuenta_id;

  for v_perfil in select * from jsonb_array_elements(coalesce(p -> 'perfiles', '[]'::jsonb))
  loop
    insert into public.cuenta_perfiles (cuenta_id, nombre)
    values (v_cuenta_id, trim(v_perfil ->> 'nombre'))
    returning id into v_perfil_id;

    update public.cuenta_perfiles
       set pin_secreto = privado.fijar_secreto(null, v_perfil ->> 'pin')
     where id = v_perfil_id;
  end loop;

  return v_cuenta_id;
end;
$$;

create or replace function public.cambiar_contrasena_cuenta(p_cuenta_id bigint, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if privado.mi_negocio() is null or not privado.puede_escribir() then
    raise exception 'No tienes permiso para cambiar credenciales' using errcode = '42501';
  end if;

  update public.cuentas
     set contrasena_secreto = privado.fijar_secreto(contrasena_secreto, p_valor)
   where id = p_cuenta_id and negocio_id = privado.mi_negocio();

  if not found then
    raise exception 'La cuenta % no existe', p_cuenta_id;
  end if;
end;
$$;

create or replace function public.cambiar_pin_perfil(p_perfil_id bigint, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if privado.mi_negocio() is null or not privado.puede_escribir() then
    raise exception 'No tienes permiso para cambiar credenciales' using errcode = '42501';
  end if;

  update public.cuenta_perfiles
     set pin_secreto = privado.fijar_secreto(pin_secreto, p_valor)
   where id = p_perfil_id and negocio_id = privado.mi_negocio();

  if not found then
    raise exception 'El perfil % no existe', p_perfil_id;
  end if;
end;
$$;

-- Solo quien pertenece al negocio de la cuenta puede ver sus credenciales.
-- La admin no pertenece a ningún negocio, así que nunca las ve.
create or replace function public.ver_credenciales(p_cuenta_id bigint, p_perfil_id bigint default null)
returns table (contrasena text, pin text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_negocio bigint := (
    select negocio_id from public.perfiles where id = (select auth.uid()) and activo
  );
begin
  if v_negocio is null or not privado.puede_leer() then
    raise exception 'No tienes permiso para ver credenciales' using errcode = '42501';
  end if;

  if not exists (select 1 from public.cuentas where id = p_cuenta_id and negocio_id = v_negocio) then
    raise exception 'La cuenta no existe' using errcode = '42501';
  end if;

  if p_perfil_id is not null and not exists (
    select 1 from public.cuenta_perfiles where id = p_perfil_id and cuenta_id = p_cuenta_id
  ) then
    raise exception 'El perfil no pertenece a esta cuenta';
  end if;

  insert into public.credenciales_lecturas (cuenta_id, perfil_id, leido_por)
  values (p_cuenta_id, p_perfil_id, auth.uid());

  return query
  select
    (select ds.decrypted_secret from vault.decrypted_secrets ds where ds.id = c.contrasena_secreto),
    (select ds.decrypted_secret from vault.decrypted_secrets ds
       join public.cuenta_perfiles cp on cp.pin_secreto = ds.id
      where cp.id = p_perfil_id)
  from public.cuentas c
  where c.id = p_cuenta_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 13. RLS: cada negocio ve y cambia solo lo suyo
-- ---------------------------------------------------------------------
alter table public.configuracion  enable row level security;
alter table public.negocios       enable row level security;
alter table public.pagos          enable row level security;
alter table public.admin_acciones enable row level security;

revoke all on public.configuracion, public.negocios, public.pagos, public.admin_acciones from anon;

-- configuración: todos la leen, solo la admin la cambia
revoke insert, delete on public.configuracion from authenticated;
create policy "todos leen la configuracion" on public.configuracion
  for select to authenticated using (true);
create policy "admin cambia la configuracion" on public.configuracion
  for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- negocios: cada uno ve el suyo; la admin, todos. Solo se cambian por funciones.
revoke insert, update, delete on public.negocios from authenticated;
create policy "ver mi negocio" on public.negocios
  for select to authenticated
  using (id = (select privado.mi_negocio()) or (select privado.es_admin()));

-- pagos: el vendedor sube y ve los suyos (aunque esté bloqueado: así reactiva)
revoke insert, update, delete on public.pagos from authenticated;
grant insert (monto, metodo, numero_operacion, comprobante_path) on public.pagos to authenticated;
create policy "ver mis pagos" on public.pagos
  for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) or (select privado.es_admin()));
create policy "subir mi pago" on public.pagos
  for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and estado = 'pendiente');

revoke insert, update, delete on public.admin_acciones from authenticated;
create policy "admin lee sus acciones" on public.admin_acciones
  for select to authenticated using ((select privado.es_admin()));

-- perfiles: el propio, y la admin ve todos
drop policy if exists "admin gestiona perfiles" on public.perfiles;
create policy "admin gestiona perfiles" on public.perfiles
  for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- Quita las políticas antiguas (miembros del equipo único)
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('plataformas', 'productos', 'clientes', 'suscripciones',
                        'proveedores', 'cuentas', 'cuenta_perfiles', 'credenciales_lecturas')
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end;
$$;

-- plataformas: comunes para todos; propias solo de su negocio
create policy "ver plataformas" on public.plataformas for select to authenticated
  using (negocio_id is null
         or (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())));
create policy "crear plataforma propia" on public.plataformas for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
create policy "editar plataforma propia" on public.plataformas for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()))
  with check (negocio_id = (select privado.mi_negocio()));
create policy "borrar plataforma propia" on public.plataformas for delete to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
create policy "admin crea plataformas comunes" on public.plataformas for insert to authenticated
  with check (negocio_id is null and (select privado.es_admin()));
create policy "admin edita plataformas comunes" on public.plataformas for update to authenticated
  using (negocio_id is null and (select privado.es_admin()))
  with check (negocio_id is null);
create policy "admin borra plataformas comunes" on public.plataformas for delete to authenticated
  using (negocio_id is null and (select privado.es_admin()));

-- Mismo patrón para el resto de tablas del negocio
do $$
declare
  t text;
begin
  foreach t in array array['productos', 'clientes', 'proveedores', 'cuentas', 'cuenta_perfiles']
  loop
    execute format($f$
      create policy "negocio lee" on public.%1$I for select to authenticated
        using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer()));
      create policy "negocio crea" on public.%1$I for insert to authenticated
        with check (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
      create policy "negocio edita" on public.%1$I for update to authenticated
        using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()))
        with check (negocio_id = (select privado.mi_negocio()));
      create policy "negocio borra" on public.%1$I for delete to authenticated
        using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
    $f$, t);
  end loop;
end;
$$;

-- ventas: no se borran nunca (se anulan)
create policy "negocio lee" on public.suscripciones for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer()));
create policy "negocio crea" on public.suscripciones for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
create policy "negocio edita" on public.suscripciones for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()))
  with check (negocio_id = (select privado.mi_negocio()));

-- quién vio contraseñas: solo el dueño del negocio
create policy "dueno lee registro de credenciales" on public.credenciales_lecturas
  for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.es_dueno()));

-- ---------------------------------------------------------------------
-- 14. Vistas: agregan el logo y el negocio (columnas al final)
-- ---------------------------------------------------------------------
create or replace view public.v_suscripciones with (security_invoker = true) as
select
  s.id,
  s.fecha_venta,
  s.fecha_inicio,
  s.fecha_fin,
  s.precio_venta,
  s.costo,
  s.precio_venta - s.costo        as ganancia,
  s.metodo_pago,
  s.notas,
  s.renovacion_de,
  s.anulada,
  s.anulada_motivo,
  s.creado_en,
  c.id        as cliente_id,
  c.nombre    as cliente_nombre,
  c.telefono  as cliente_telefono,
  p.id        as producto_id,
  p.nombre    as producto_nombre,
  p.tipo_cuenta,
  pl.id       as plataforma_id,
  pl.nombre   as plataforma_nombre,
  pl.color    as plataforma_color,
  r.renovada,
  case
    when s.anulada                 then 'anulada'
    when r.renovada                then 'renovada'
    when s.fecha_fin <  d.hoy      then 'vencida'
    when s.fecha_fin <= d.hoy + 3  then 'por_vencer'
    else 'vigente'
  end                              as estado,
  s.fecha_fin - d.hoy              as dias_restantes,
  s.negocio_id,
  pl.logo_url as plataforma_logo
from public.suscripciones s
join public.clientes    c  on c.id  = s.cliente_id
join public.productos   p  on p.id  = s.producto_id
join public.plataformas pl on pl.id = p.plataforma_id
cross join lateral (select (now() at time zone 'America/Lima')::date as hoy) d
cross join lateral (
  select exists (
    select 1 from public.suscripciones x
    where x.renovacion_de = s.id and not x.anulada
  ) as renovada
) r;

create or replace view public.v_ingresos_plataforma_mes with (security_invoker = true) as
select
  date_trunc('month', s.fecha_venta)::date as mes,
  pl.id                                    as plataforma_id,
  pl.nombre                                as plataforma_nombre,
  pl.color                                 as plataforma_color,
  count(*)                                 as ventas,
  sum(s.precio_venta)                      as ingresos,
  sum(s.precio_venta - s.costo)            as ganancia,
  pl.logo_url                              as plataforma_logo
from public.suscripciones s
join public.productos   p  on p.id  = s.producto_id
join public.plataformas pl on pl.id = p.plataforma_id
where not s.anulada
group by 1, 2, 3, 4, 8;

-- ---------------------------------------------------------------------
-- 15. Archivos: comprobantes (privado) y logos (público)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('comprobantes', 'comprobantes', false, 5242880,
   array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('logos', 'logos', true, 1048576,
   array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

-- comprobantes/<negocio_id>/archivo
create policy "vendedor sube su comprobante" on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes'
              and (storage.foldername(name))[1] = (select privado.mi_negocio())::text);
create policy "vendedor ve su comprobante" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes'
         and ((storage.foldername(name))[1] = (select privado.mi_negocio())::text
              or (select privado.es_admin())));

-- logos/comunes/… (admin) y logos/<negocio_id>/… (vendedor)
create policy "admin sube logos comunes" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = 'comunes'
              and (select privado.es_admin()));
create policy "admin cambia logos comunes" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = 'comunes'
         and (select privado.es_admin()));
create policy "admin borra logos comunes" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = 'comunes'
         and (select privado.es_admin()));
create policy "vendedor sube sus logos" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos'
              and (storage.foldername(name))[1] = (select privado.mi_negocio())::text
              and (select privado.puede_escribir()));
create policy "vendedor cambia sus logos" on storage.objects for update to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] = (select privado.mi_negocio())::text);
create policy "vendedor borra sus logos" on storage.objects for delete to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] = (select privado.mi_negocio())::text);
