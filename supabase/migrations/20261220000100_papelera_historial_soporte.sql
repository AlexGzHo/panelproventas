-- =====================================================================
-- PANEL PROVENTAS — Fase 2: papelera, historial y acceso de soporte
--
--   * Papelera: clientes, cuentas y perfiles no se borran al momento. Van
--     a la papelera 30 días y se pueden restaurar. Después se borran solos
--     (los que tienen ventas se quedan, porque las ventas no se borran).
--   * Historial: cada cambio queda registrado con quién y cuándo. Nunca
--     guarda contraseñas ni PIN: solo anota que se cambiaron.
--   * Soporte: el dueño del negocio puede dar acceso temporal a la admin
--     para revisar un problema. Es de solo lectura, sin contraseñas, y
--     cada entrada queda registrada para el dueño.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Papelera
-- ---------------------------------------------------------------------
alter table public.clientes
  add column archivado_en  timestamptz,
  add column archivado_por uuid references auth.users (id) on delete set null;
alter table public.cuentas
  add column archivado_en  timestamptz,
  add column archivado_por uuid references auth.users (id) on delete set null;
alter table public.cuenta_perfiles
  add column archivado_en  timestamptz,
  add column archivado_por uuid references auth.users (id) on delete set null;

create index clientes_papelera_idx        on public.clientes (negocio_id, archivado_en) where archivado_en is not null;
create index cuentas_papelera_idx         on public.cuentas (negocio_id, archivado_en) where archivado_en is not null;
create index cuenta_perfiles_papelera_idx on public.cuenta_perfiles (negocio_id, archivado_en) where archivado_en is not null;

-- La fecha y quién la archivó las pone la base, no el navegador
create or replace function privado.marcar_archivado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.archivado_en is distinct from old.archivado_en then
    if new.archivado_en is null then
      new.archivado_por := null;
    else
      new.archivado_en  := now();
      new.archivado_por := auth.uid();
    end if;
  end if;
  return new;
end;
$$;

create trigger clientes_archivado        before update on public.clientes
  for each row execute function privado.marcar_archivado();
create trigger cuentas_archivado         before update on public.cuentas
  for each row execute function privado.marcar_archivado();
create trigger cuenta_perfiles_archivado before update on public.cuenta_perfiles
  for each row execute function privado.marcar_archivado();

grant update (archivado_en) on public.cuentas, public.cuenta_perfiles to authenticated;

-- Vacía lo que lleva más de 30 días en la papelera (lo llama el cron diario)
create or replace function privado.vaciar_papelera(p_dias integer default 30)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_total integer := 0;
  v_n     integer;
begin
  delete from public.cuenta_perfiles cp
   where cp.archivado_en < now() - make_interval(days => p_dias)
     and not exists (select 1 from public.suscripciones s where s.cuenta_perfil_id = cp.id);
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  delete from public.cuentas c
   where c.archivado_en < now() - make_interval(days => p_dias)
     and not exists (select 1 from public.suscripciones s where s.cuenta_id = c.id);
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  delete from public.clientes cl
   where cl.archivado_en < now() - make_interval(days => p_dias)
     and not exists (select 1 from public.suscripciones s where s.cliente_id = cl.id);
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  -- El historial se guarda 180 días
  delete from public.historial where hecho_en < now() - interval '180 days';
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Historial de cambios
-- ---------------------------------------------------------------------
create table public.historial (
  id           bigint generated always as identity primary key,
  negocio_id   bigint not null references public.negocios (id) on delete cascade,
  tabla        text not null,
  registro_id  bigint not null,
  accion       text not null check (accion in ('crear', 'editar', 'borrar', 'archivar', 'restaurar')),
  resumen      text,              -- nombre legible del registro (cliente, cuenta…)
  cambios      jsonb,             -- { campo: [antes, después] }; nunca contraseñas ni PIN
  hecho_por    uuid references auth.users (id) on delete set null,
  hecho_en     timestamptz not null default now()
);

create index historial_negocio_idx  on public.historial (negocio_id, hecho_en desc);
create index historial_registro_idx on public.historial (tabla, registro_id, hecho_en desc);

create or replace function privado.registrar_historial()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  -- columnas que no se guardan nunca (secretos) o que no aportan
  v_fuera   text[] := array['contrasena_secreto', 'pin_secreto', 'actualizado_en', 'creado_en',
                            'archivado_por', 'creado_por', 'negocio_id', 'id'];
  v_antes   jsonb;
  v_despues jsonb;
  v_cambios jsonb := '{}'::jsonb;
  v_accion  text;
  v_negocio bigint;
  v_id      bigint;
  v_clave   text;
  v_resumen text;
  v_fila    jsonb;
begin
  if tg_op = 'DELETE' then
    v_antes := to_jsonb(old) - v_fuera;
    v_fila := to_jsonb(old);
    v_accion := 'borrar';
    v_cambios := v_antes;
  elsif tg_op = 'INSERT' then
    v_despues := to_jsonb(new) - v_fuera;
    v_fila := to_jsonb(new);
    v_accion := 'crear';
    v_cambios := jsonb_strip_nulls(v_despues);
  else
    v_antes := to_jsonb(old) - v_fuera;
    v_despues := to_jsonb(new) - v_fuera;
    v_fila := to_jsonb(new);
    for v_clave in select jsonb_object_keys(v_despues) loop
      if v_antes -> v_clave is distinct from v_despues -> v_clave then
        v_cambios := v_cambios || jsonb_build_object(
          v_clave, jsonb_build_array(v_antes -> v_clave, v_despues -> v_clave));
      end if;
    end loop;
    if v_cambios = '{}'::jsonb then
      return null;   -- no cambió nada que valga la pena anotar
    end if;
    v_accion := case
      when v_cambios ? 'archivado_en' and (v_despues ->> 'archivado_en') is not null then 'archivar'
      when v_cambios ? 'archivado_en' then 'restaurar'
      else 'editar'
    end;
  end if;

  v_negocio := (v_fila ->> 'negocio_id')::bigint;
  v_id      := (v_fila ->> 'id')::bigint;
  if v_negocio is null
     or not exists (select 1 from public.negocios where id = v_negocio) then
    return null;     -- plataformas comunes, o un negocio que se está borrando
  end if;

  v_resumen := coalesce(v_fila ->> 'nombre', v_fila ->> 'correo', v_fila ->> 'usuario');
  if tg_table_name = 'suscripciones' then
    select 'Venta a ' || c.nombre into v_resumen
      from public.clientes c where c.id = (v_fila ->> 'cliente_id')::bigint;
  end if;

  insert into public.historial (negocio_id, tabla, registro_id, accion, resumen, cambios, hecho_por)
  values (v_negocio, tg_table_name, v_id, v_accion, v_resumen, v_cambios, auth.uid());
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['plataformas', 'productos', 'clientes', 'proveedores',
                           'cuentas', 'cuenta_perfiles', 'suscripciones']
  loop
    execute format(
      'create trigger %1$s_historial after insert or update or delete on public.%1$I
         for each row execute function privado.registrar_historial()', t);
  end loop;
end;
$$;

-- Cambiar una contraseña o un PIN no toca la fila (el secreto vive en
-- Vault), así que estas funciones lo anotan a mano, sin el valor.
create or replace function public.cambiar_contrasena_cuenta(p_cuenta_id bigint, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cuenta public.cuentas;
begin
  if not privado.es_vendedor_del_negocio() or not privado.puede_escribir() then
    raise exception 'No tienes permiso para cambiar credenciales' using errcode = '42501';
  end if;

  update public.cuentas
     set contrasena_secreto = privado.fijar_secreto(contrasena_secreto, p_valor)
   where id = p_cuenta_id and negocio_id = privado.mi_negocio()
  returning * into v_cuenta;

  if not found then
    raise exception 'La cuenta % no existe', p_cuenta_id;
  end if;

  insert into public.historial (negocio_id, tabla, registro_id, accion, resumen, cambios, hecho_por)
  values (v_cuenta.negocio_id, 'cuentas', v_cuenta.id, 'editar',
          coalesce(v_cuenta.correo, v_cuenta.usuario),
          jsonb_build_object('contrasena',
            case when coalesce(trim(p_valor), '') = '' then 'borrada' else 'cambiada' end),
          auth.uid());
end;
$$;

create or replace function public.cambiar_pin_perfil(p_perfil_id bigint, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.cuenta_perfiles;
begin
  if not privado.es_vendedor_del_negocio() or not privado.puede_escribir() then
    raise exception 'No tienes permiso para cambiar credenciales' using errcode = '42501';
  end if;

  update public.cuenta_perfiles
     set pin_secreto = privado.fijar_secreto(pin_secreto, p_valor)
   where id = p_perfil_id and negocio_id = privado.mi_negocio()
  returning * into v_perfil;

  if not found then
    raise exception 'El perfil % no existe', p_perfil_id;
  end if;

  insert into public.historial (negocio_id, tabla, registro_id, accion, resumen, cambios, hecho_por)
  values (v_perfil.negocio_id, 'cuenta_perfiles', v_perfil.id, 'editar', v_perfil.nombre,
          jsonb_build_object('pin',
            case when coalesce(trim(p_valor), '') = '' then 'borrado' else 'cambiado' end),
          auth.uid());
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Acceso de soporte
-- ---------------------------------------------------------------------
create table public.accesos_soporte (
  id            bigint generated always as identity primary key,
  negocio_id    bigint not null references public.negocios (id) on delete cascade,
  otorgado_por  uuid references auth.users (id) on delete set null,
  motivo        text,
  desde         timestamptz not null default now(),
  hasta         timestamptz not null,
  revocado_en   timestamptz,
  check (hasta > desde)
);

create index accesos_soporte_negocio_idx on public.accesos_soporte (negocio_id, desde desc);

create table public.soporte_visitas (
  id          bigint generated always as identity primary key,
  acceso_id   bigint not null references public.accesos_soporte (id) on delete cascade,
  negocio_id  bigint not null references public.negocios (id) on delete cascade,
  admin_id    uuid references auth.users (id) on delete set null,
  entrado_en  timestamptz not null default now()
);

create index soporte_visitas_negocio_idx on public.soporte_visitas (negocio_id, entrado_en desc);

-- Negocio que la admin está mirando (solo vale mientras el acceso siga vigente)
alter table public.perfiles
  add column soporte_negocio_id bigint references public.negocios (id) on delete set null;

-- ¿Pertenece de verdad al negocio? (la admin en soporte no)
create or replace function privado.es_vendedor_del_negocio()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and activo and negocio_id is not null
  );
$$;

create or replace function privado.mi_negocio()
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    pf.negocio_id,
    case when pf.rol = 'admin' and exists (
      select 1 from public.accesos_soporte a
      where a.negocio_id = pf.soporte_negocio_id
        and a.revocado_en is null and now() < a.hasta
    ) then pf.soporte_negocio_id end)
  from public.perfiles pf
  where pf.id = (select auth.uid()) and pf.activo;
$$;

-- En soporte se puede mirar aunque el negocio esté vencido, pero nunca cambiar
create or replace function privado.puede_leer()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when privado.mi_negocio() is null then false
    when not privado.es_vendedor_del_negocio() then true
    else coalesce(privado.estado_de(privado.mi_negocio())
                  in ('prueba', 'activo', 'por_vencer', 'solo_lectura'), false)
  end;
$$;

create or replace function privado.puede_escribir()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.es_vendedor_del_negocio()
     and coalesce(privado.estado_de(privado.mi_negocio()) in ('prueba', 'activo', 'por_vencer'), false);
$$;

revoke all on function privado.es_vendedor_del_negocio() from public, anon;
grant execute on function privado.es_vendedor_del_negocio() to authenticated;

-- El dueño da acceso por unas horas
create or replace function public.dar_acceso_soporte(p_horas integer, p_motivo text default null)
returns timestamptz
language plpgsql security definer
set search_path = ''
as $$
declare
  v_hasta timestamptz;
begin
  if not privado.es_dueno() or not privado.es_vendedor_del_negocio() then
    raise exception 'Solo el dueño del negocio puede dar acceso de soporte' using errcode = '42501';
  end if;
  if p_horas is null or p_horas < 1 or p_horas > 72 then
    raise exception 'Elige entre 1 y 72 horas';
  end if;

  update public.accesos_soporte set revocado_en = now()
   where negocio_id = privado.mi_negocio() and revocado_en is null and hasta > now();

  insert into public.accesos_soporte (negocio_id, otorgado_por, motivo, hasta)
  values (privado.mi_negocio(), auth.uid(), nullif(trim(p_motivo), ''),
          now() + make_interval(hours => p_horas))
  returning hasta into v_hasta;
  return v_hasta;
end;
$$;

create or replace function public.quitar_acceso_soporte()
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.es_dueno() or not privado.es_vendedor_del_negocio() then
    raise exception 'Solo el dueño del negocio puede quitar el acceso' using errcode = '42501';
  end if;
  update public.accesos_soporte set revocado_en = now()
   where negocio_id = privado.mi_negocio() and revocado_en is null and hasta > now();
  update public.perfiles set soporte_negocio_id = null
   where soporte_negocio_id = privado.mi_negocio();
end;
$$;

create or replace function public.admin_entrar_soporte(p_negocio bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_acceso bigint;
begin
  perform privado.exigir_admin();
  select id into v_acceso from public.accesos_soporte
   where negocio_id = p_negocio and revocado_en is null and now() < hasta
   order by desde desc limit 1;
  if v_acceso is null then
    raise exception 'Este negocio no te ha dado acceso de soporte' using errcode = '42501';
  end if;

  update public.perfiles set soporte_negocio_id = p_negocio where id = auth.uid();
  insert into public.soporte_visitas (acceso_id, negocio_id, admin_id)
  values (v_acceso, p_negocio, auth.uid());
  insert into public.admin_acciones (negocio_id, accion, detalle)
  values (p_negocio, 'entrar_soporte', null);
end;
$$;

create or replace function public.admin_salir_soporte()
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update public.perfiles set soporte_negocio_id = null where id = auth.uid();
end;
$$;

-- mi_suscripcion y admin_negocios ahora saben del soporte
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
  en_soporte      boolean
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
    pf.negocio_id is not null
      and privado.estado_negocio(n.suspendido, n.exento, n.prueba_hasta, n.pagado_hasta)
          in ('prueba', 'activo', 'por_vencer'),
    n.dueno_id = (select auth.uid()),
    pf.rol = 'admin',
    exists (select 1 from public.pagos p where p.negocio_id = n.id and p.estado = 'pendiente'),
    pf.negocio_id is null
  from public.perfiles pf
  join public.negocios n on n.id = privado.mi_negocio()
  cross join public.configuracion c
  where pf.id = (select auth.uid()) and pf.activo
  union all
  select null, null, 'admin', null, null, null, null, null, null, null, false, false, true, false, false
  from public.perfiles pf
  where pf.id = (select auth.uid()) and pf.activo and pf.rol = 'admin'
    and privado.mi_negocio() is null;
$$;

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
  soporte_hasta   timestamptz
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
    (select max(a.hasta) from public.accesos_soporte a
      where a.negocio_id = n.id and a.revocado_en is null and a.hasta > now())
  from public.negocios n
  left join auth.users u     on u.id  = n.dueno_id
  left join public.perfiles pf on pf.id = n.dueno_id
  order by n.creado_en desc;
end;
$$;

revoke all on function public.dar_acceso_soporte(integer, text), public.quitar_acceso_soporte(),
  public.admin_entrar_soporte(bigint), public.admin_salir_soporte(),
  privado.vaciar_papelera(integer)
  from public, anon;
grant execute on function public.dar_acceso_soporte(integer, text), public.quitar_acceso_soporte(),
  public.admin_entrar_soporte(bigint), public.admin_salir_soporte()
  to authenticated;
revoke all on function privado.vaciar_papelera(integer) from authenticated;

-- ---------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------
alter table public.historial       enable row level security;
alter table public.accesos_soporte enable row level security;
alter table public.soporte_visitas enable row level security;

revoke all on public.historial, public.accesos_soporte, public.soporte_visitas from anon;
revoke insert, update, delete on public.historial, public.accesos_soporte, public.soporte_visitas
  from authenticated;

create policy "dueno lee historial" on public.historial for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.es_dueno()));
create policy "dueno lee sus accesos de soporte" on public.accesos_soporte for select to authenticated
  using ((negocio_id = (select privado.mi_negocio()) and (select privado.es_dueno()))
         or (select privado.es_admin()));
-- La admin en modo soporte no puede subir pagos por el vendedor
drop policy if exists "subir mi pago" on public.pagos;
create policy "subir mi pago" on public.pagos
  for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and estado = 'pendiente'
              and (select privado.es_vendedor_del_negocio()));

create policy "dueno lee visitas de soporte" on public.soporte_visitas for select to authenticated
  using ((negocio_id = (select privado.mi_negocio()) and (select privado.es_dueno()))
         or (select privado.es_admin()));
