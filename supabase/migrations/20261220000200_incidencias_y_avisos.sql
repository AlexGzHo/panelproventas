-- =====================================================================
-- PANEL PROVENTAS — Fase 3: incidencias y avisos por Telegram
--
--   * Incidencias: cuando una cuenta se cae o cambian sus datos, el
--     vendedor lo anota y, al resolverla, puede dar días extra a la venta
--     afectada o a todos los clientes activos de esa cuenta.
--   * Mis avisos: cada negocio tiene su plantilla (con emojis y campos
--     {cliente} {plataforma} {fecha} {dias} {precio} {pago} {vendedor}),
--     los días en que se avisa (por ejemplo 3, 2, 1 y 0) y su conexión
--     con el bot de Telegram de la plataforma.
--   * Cada mañana el bot manda al vendedor los avisos del día, uno por
--     cliente, listos para reenviar o con botón de WhatsApp. Si el
--     cliente vinculó su Telegram, el bot le avisa directo.
--   * Sin duplicados: cada aviso se «reclama» antes de enviarse y queda
--     anotado. Los que fallan se reintentan hasta 3 veces.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Incidencias
-- ---------------------------------------------------------------------
create table public.incidencias (
  id              bigint generated always as identity primary key,
  negocio_id      bigint not null default privado.mi_negocio()
                  references public.negocios (id) on delete cascade,
  cuenta_id       bigint references public.cuentas (id) on delete set null,
  suscripcion_id  bigint references public.suscripciones (id) on delete set null,
  tipo            text not null default 'caida'
                  check (tipo in ('caida', 'cambio_acceso', 'perfil_ocupado', 'pago', 'otro')),
  descripcion     text not null check (length(trim(descripcion)) > 0),
  estado          text not null default 'abierta' check (estado in ('abierta', 'resuelta')),
  dias_extra      smallint not null default 0 check (dias_extra between 0 and 60),
  ventas_extendidas integer not null default 0,
  solucion        text,
  creado_por      uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en       timestamptz not null default now(),
  resuelta_por    uuid references auth.users (id) on delete set null,
  resuelta_en     timestamptz
);

create index incidencias_negocio_idx on public.incidencias (negocio_id, estado, creado_en desc);
create index incidencias_cuenta_idx  on public.incidencias (cuenta_id) where cuenta_id is not null;

create or replace function privado.validar_incidencia()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if (new.cuenta_id is not null and not exists (
        select 1 from public.cuentas where id = new.cuenta_id and negocio_id = new.negocio_id))
     or (new.suscripcion_id is not null and not exists (
        select 1 from public.suscripciones where id = new.suscripcion_id and negocio_id = new.negocio_id))
  then
    raise exception 'La incidencia apunta a datos de otro negocio' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger incidencias_validar before insert or update on public.incidencias
  for each row execute function privado.validar_incidencia();

-- Resuelve y, si se piden días extra, alarga las ventas afectadas:
-- la venta de la incidencia, o todas las ventas activas de la cuenta.
create or replace function public.resolver_incidencia(
  p_incidencia bigint, p_dias_extra integer default 0, p_solucion text default null
)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_inc   public.incidencias;
  v_hoy   date := (now() at time zone 'America/Lima')::date;
  v_total integer := 0;
begin
  if not privado.es_vendedor_del_negocio() or not privado.puede_escribir() then
    raise exception 'No tienes permiso para resolver incidencias' using errcode = '42501';
  end if;
  if coalesce(p_dias_extra, 0) not between 0 and 60 then
    raise exception 'Los días extra van de 0 a 60';
  end if;

  select * into v_inc from public.incidencias
   where id = p_incidencia and negocio_id = privado.mi_negocio() for update;
  if not found then
    raise exception 'La incidencia no existe';
  end if;
  if v_inc.estado = 'resuelta' then
    raise exception 'Esta incidencia ya está resuelta';
  end if;

  if coalesce(p_dias_extra, 0) > 0 then
    if v_inc.suscripcion_id is not null then
      update public.suscripciones
         set fecha_fin = fecha_fin + p_dias_extra
       where id = v_inc.suscripcion_id and not anulada;
      get diagnostics v_total = row_count;
    elsif v_inc.cuenta_id is not null then
      update public.suscripciones s
         set fecha_fin = s.fecha_fin + p_dias_extra
       where s.cuenta_id = v_inc.cuenta_id
         and s.negocio_id = v_inc.negocio_id
         and not s.anulada
         and s.fecha_fin >= v_hoy
         and not exists (select 1 from public.suscripciones x
                          where x.renovacion_de = s.id and not x.anulada);
      get diagnostics v_total = row_count;
    end if;
  end if;

  update public.incidencias
     set estado = 'resuelta', dias_extra = coalesce(p_dias_extra, 0),
         ventas_extendidas = v_total, solucion = nullif(trim(p_solucion), ''),
         resuelta_por = auth.uid(), resuelta_en = now()
   where id = p_incidencia;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Ajustes de avisos de cada negocio
-- ---------------------------------------------------------------------
create table public.ajustes_negocio (
  negocio_id             bigint primary key references public.negocios (id) on delete cascade,
  nombre_visible         text,       -- lo que sale en {vendedor}; si está vacío, el nombre del negocio
  plantilla_aviso        text not null default
    E'Hola {cliente} 👋\nTu {plataforma} vence el {fecha} ({dias}) ⏳\nRenueva ahora por {precio} con {pago} y sigue sin cortes 🎬\n— {vendedor}'
    check (length(plantilla_aviso) between 1 and 1000),
  dias_aviso             smallint[] not null default array[3, 1, 0]::smallint[]
    check (cardinality(dias_aviso) between 1 and 6
           and 0 <= all (dias_aviso) and 30 >= all (dias_aviso)),
  pago_texto             text not null default '' check (length(pago_texto) <= 200),
  avisos_activos         boolean not null default true,
  avisar_clientes        boolean not null default true,   -- mensaje directo a clientes vinculados
  aviso_correo           boolean not null default false,  -- respaldo por correo, si está configurado
  telegram_chat_id       bigint,
  telegram_nombre        text,
  telegram_conectado_en  timestamptz,
  telegram_codigo        text unique,
  telegram_codigo_hasta  timestamptz,
  actualizado_en         timestamptz not null default now()
);

create trigger ajustes_negocio_actualizado
  before update on public.ajustes_negocio
  for each row execute function privado.marcar_actualizado();

insert into public.ajustes_negocio (negocio_id) select id from public.negocios;

create or replace function privado.crear_ajustes_negocio()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.ajustes_negocio (negocio_id, nombre_visible)
  values (new.id, new.nombre) on conflict do nothing;
  return null;
end;
$$;

create trigger negocios_crear_ajustes
  after insert on public.negocios
  for each row execute function privado.crear_ajustes_negocio();

-- ---------------------------------------------------------------------
-- 3. Telegram de los clientes
-- ---------------------------------------------------------------------
alter table public.clientes
  add column telegram_chat_id      bigint,
  add column telegram_codigo       text unique,
  add column telegram_vinculado_en timestamptz;

-- El navegador ya no puede escribir cualquier columna de clientes:
-- el chat de Telegram solo lo pone el bot cuando el cliente se vincula.
revoke insert, update on public.clientes from authenticated;
grant insert (nombre, telefono, email, notas) on public.clientes to authenticated;
grant update (nombre, telefono, email, notas, archivado_en) on public.clientes to authenticated;

-- Código de un solo uso para conectar el Telegram del vendedor
create or replace function public.codigo_telegram_vendedor()
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_codigo text := 'v' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20);
begin
  if not privado.es_vendedor_del_negocio() then
    raise exception 'Solo el vendedor puede conectar su Telegram' using errcode = '42501';
  end if;
  update public.ajustes_negocio
     set telegram_codigo = v_codigo, telegram_codigo_hasta = now() + interval '1 day'
   where negocio_id = privado.mi_negocio();
  return v_codigo;
end;
$$;

create or replace function public.desconectar_telegram_vendedor()
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.es_vendedor_del_negocio() then
    raise exception 'Solo el vendedor puede desconectar su Telegram' using errcode = '42501';
  end if;
  update public.ajustes_negocio
     set telegram_chat_id = null, telegram_nombre = null, telegram_conectado_en = null,
         telegram_codigo = null, telegram_codigo_hasta = null
   where negocio_id = privado.mi_negocio();
end;
$$;

-- Código para que un cliente reciba sus recordatorios directo
create or replace function public.codigo_telegram_cliente(p_cliente bigint)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_codigo text;
begin
  if not privado.es_vendedor_del_negocio() or not privado.puede_escribir() then
    raise exception 'No tienes permiso' using errcode = '42501';
  end if;

  select telegram_codigo into v_codigo from public.clientes
   where id = p_cliente and negocio_id = privado.mi_negocio();
  if not found then
    raise exception 'El cliente no existe';
  end if;

  if v_codigo is null then
    v_codigo := 'c' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20);
    update public.clientes set telegram_codigo = v_codigo where id = p_cliente;
  end if;
  return v_codigo;
end;
$$;

create or replace function public.desvincular_telegram_cliente(p_cliente bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not privado.es_vendedor_del_negocio() then
    raise exception 'No tienes permiso' using errcode = '42501';
  end if;
  update public.clientes
     set telegram_chat_id = null, telegram_vinculado_en = null, telegram_codigo = null
   where id = p_cliente and negocio_id = privado.mi_negocio();
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Registro de avisos enviados (evita duplicados y permite reintentos)
-- ---------------------------------------------------------------------
create table public.avisos_enviados (
  id              bigint generated always as identity primary key,
  negocio_id      bigint not null references public.negocios (id) on delete cascade,
  suscripcion_id  bigint not null references public.suscripciones (id) on delete cascade,
  destino         text not null check (destino in ('vendedor', 'cliente', 'correo')),
  fecha_fin       date not null,      -- vencimiento al que corresponde el aviso
  dias            smallint not null,  -- días que faltaban
  estado          text not null default 'enviando' check (estado in ('enviando', 'enviado', 'error')),
  intentos        smallint not null default 1,
  ultimo_error    text,
  reclamado_en    timestamptz not null default now(),
  enviado_en      timestamptz,
  unique (suscripcion_id, destino, fecha_fin, dias)
);

create index avisos_enviados_negocio_idx on public.avisos_enviados (negocio_id, reclamado_en desc);

-- Avisos al vendedor sobre su propia suscripción a la plataforma
create table public.avisos_suscripcion (
  negocio_id  bigint not null references public.negocios (id) on delete cascade,
  vence       date not null,
  dias        smallint not null,
  enviado_en  timestamptz not null default now(),
  primary key (negocio_id, vence, dias)
);

-- Un solo saludo por vendedor y día
create table public.avisos_resumenes (
  negocio_id  bigint not null references public.negocios (id) on delete cascade,
  fecha       date not null,
  primary key (negocio_id, fecha)
);

-- ---------------------------------------------------------------------
-- 5. Funciones que usa el bot (solo con la llave de servicio)
-- ---------------------------------------------------------------------

-- Toma hasta p_limite avisos pendientes de hoy y los marca «enviando».
-- Dos ejecuciones a la vez nunca toman el mismo aviso.
create or replace function public.bot_reclamar_avisos(p_limite integer default 200, p_con_correo boolean default false)
returns table (
  aviso_id          bigint,
  destino           text,
  negocio_id        bigint,
  chat_id           bigint,
  correo            text,
  cliente_nombre    text,
  cliente_telefono  text,
  cliente_vinculado boolean,
  plataforma        text,
  fecha_fin         date,
  dias              integer,
  precio            numeric,
  plantilla         text,
  pago_texto        text,
  vendedor          text
)
language plpgsql security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  return query
  with candidatos as (
    select s.id as suscripcion_id, s.negocio_id, s.fecha_fin,
           (s.fecha_fin - v_hoy)::smallint as dias,
           a.telegram_chat_id as chat_vendedor,
           c.telegram_chat_id as chat_cliente,
           a.avisar_clientes, a.aviso_correo
      from public.suscripciones s
      join public.negocios n        on n.id = s.negocio_id
      join public.ajustes_negocio a on a.negocio_id = s.negocio_id
      join public.clientes c        on c.id = s.cliente_id
      join public.productos p       on p.id = s.producto_id
     where not s.anulada
       and a.avisos_activos
       and c.archivado_en is null
       and (s.fecha_fin - v_hoy) = any (a.dias_aviso)
       and privado.estado_negocio(n.suspendido, n.exento, n.prueba_hasta, n.pagado_hasta)
           in ('prueba', 'activo', 'por_vencer')
       and not exists (select 1 from public.suscripciones x
                        where x.renovacion_de = s.id and not x.anulada)
       -- ni si el cliente ya tiene otra venta de la misma plataforma que vence después
       and not exists (select 1 from public.suscripciones y
                         join public.productos py on py.id = y.producto_id
                        where y.cliente_id = s.cliente_id and y.id <> s.id and not y.anulada
                          and y.fecha_fin > s.fecha_fin and py.plataforma_id = p.plataforma_id)
  ),
  destinos as (
    select k.*, 'vendedor'::text as destino from candidatos k where k.chat_vendedor is not null
    union all
    select k.*, 'cliente' from candidatos k where k.chat_cliente is not null and k.avisar_clientes
    union all
    select k.*, 'correo' from candidatos k
     where p_con_correo and k.aviso_correo and k.chat_vendedor is null
  ),
  pendientes as (
    select d.* from destinos d
    left join public.avisos_enviados ae
      on ae.suscripcion_id = d.suscripcion_id and ae.destino = d.destino
     and ae.fecha_fin = d.fecha_fin and ae.dias = d.dias
    where ae.id is null
       or (ae.intentos < 3 and (ae.estado = 'error'
           or (ae.estado = 'enviando' and ae.reclamado_en < now() - interval '20 minutes')))
    order by d.negocio_id, d.fecha_fin, d.suscripcion_id
    limit p_limite
  ),
  reclamados as (
    insert into public.avisos_enviados as ae (negocio_id, suscripcion_id, destino, fecha_fin, dias)
    select p.negocio_id, p.suscripcion_id, p.destino, p.fecha_fin, p.dias from pendientes p
    on conflict (suscripcion_id, destino, fecha_fin, dias) do update
       set estado = 'enviando', intentos = ae.intentos + 1, reclamado_en = now()
     where ae.intentos < 3 and (ae.estado = 'error'
           or (ae.estado = 'enviando' and ae.reclamado_en < now() - interval '20 minutes'))
    returning ae.id, ae.suscripcion_id, ae.destino
  )
  select r.id, r.destino, s.negocio_id,
         case r.destino when 'vendedor' then a.telegram_chat_id
                        when 'cliente'  then c.telegram_chat_id end,
         case when r.destino = 'correo' then u.email::text end,
         c.nombre, c.telefono, c.telegram_chat_id is not null and a.avisar_clientes,
         pl.nombre, s.fecha_fin, (s.fecha_fin - v_hoy)::integer, s.precio_venta,
         a.plantilla_aviso, a.pago_texto,
         coalesce(nullif(trim(a.nombre_visible), ''), n.nombre)
    from reclamados r
    join public.suscripciones s   on s.id = r.suscripcion_id
    join public.clientes c        on c.id = s.cliente_id
    join public.productos p       on p.id = s.producto_id
    join public.plataformas pl    on pl.id = p.plataforma_id
    join public.negocios n        on n.id = s.negocio_id
    join public.ajustes_negocio a on a.negocio_id = s.negocio_id
    left join auth.users u        on u.id = n.dueno_id
   order by s.negocio_id, r.destino, s.fecha_fin, c.nombre;
end;
$$;

create or replace function public.bot_marcar_aviso(p_aviso bigint, p_ok boolean, p_error text default null)
returns void
language sql security definer
set search_path = ''
as $$
  update public.avisos_enviados
     set estado = case when p_ok then 'enviado' else 'error' end,
         enviado_en = case when p_ok then now() end,
         ultimo_error = case when p_ok then null else left(p_error, 500) end
   where id = p_aviso;
$$;

-- ¿Toca saludar hoy a este vendedor? (devuelve true una sola vez por día)
create or replace function public.bot_reclamar_resumen(p_negocio bigint)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.avisos_resumenes (negocio_id, fecha)
  values (p_negocio, (now() at time zone 'America/Lima')::date)
  on conflict do nothing;
  return found;
end;
$$;

-- Vendedores con Telegram cuya suscripción vence pronto (una vez por día de aviso)
create or replace function public.bot_reclamar_avisos_suscripcion()
returns table (negocio_id bigint, chat_id bigint, vence date, dias integer, precio numeric, datos_pago text)
language plpgsql security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  return query
  with candidatos as (
    select n.id, a.telegram_chat_id, coalesce(n.pagado_hasta, n.prueba_hasta) as vence
      from public.negocios n
      join public.ajustes_negocio a on a.negocio_id = n.id
      cross join public.configuracion c
     where not n.exento and not n.suspendido
       and a.telegram_chat_id is not null
       and coalesce(n.pagado_hasta, n.prueba_hasta) - v_hoy in (c.dias_aviso_pago, 0)
  ),
  reclamados as (
    insert into public.avisos_suscripcion as av (negocio_id, vence, dias)
    select k.id, k.vence, (k.vence - v_hoy)::smallint from candidatos k
    on conflict do nothing
    returning av.negocio_id, av.vence, av.dias
  )
  select r.negocio_id, k.telegram_chat_id, r.vence, r.dias::integer, c.precio_mensual, c.datos_pago
    from reclamados r
    join candidatos k on k.id = r.negocio_id
    cross join public.configuracion c;
end;
$$;

-- /start con un código: conecta al vendedor o vincula a un cliente
create or replace function public.bot_vincular(p_codigo text, p_chat_id bigint, p_nombre text default null)
returns table (tipo text, nombre text, negocio text)
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_codigo like 'v%' then
    return query
    update public.ajustes_negocio a
       set telegram_chat_id = p_chat_id, telegram_nombre = left(p_nombre, 100),
           telegram_conectado_en = now(), telegram_codigo = null, telegram_codigo_hasta = null
      from public.negocios n
     where a.telegram_codigo = p_codigo and a.telegram_codigo_hasta > now() and n.id = a.negocio_id
    returning 'vendedor'::text, coalesce(nullif(trim(a.nombre_visible), ''), n.nombre), n.nombre;
  elsif p_codigo like 'c%' then
    return query
    update public.clientes c
       set telegram_chat_id = p_chat_id, telegram_vinculado_en = now(), telegram_codigo = null
      from public.negocios n
      join public.ajustes_negocio a on a.negocio_id = n.id
     where c.telegram_codigo = p_codigo and n.id = c.negocio_id and c.archivado_en is null
    returning 'cliente'::text, c.nombre, coalesce(nullif(trim(a.nombre_visible), ''), n.nombre);
  end if;
end;
$$;

-- /stop o bot bloqueado: deja de escribir a ese chat
create or replace function public.bot_desvincular(p_chat_id bigint)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_a integer; v_b integer;
begin
  update public.ajustes_negocio
     set telegram_chat_id = null, telegram_nombre = null, telegram_conectado_en = null
   where telegram_chat_id = p_chat_id;
  get diagnostics v_a = row_count;
  update public.clientes
     set telegram_chat_id = null, telegram_vinculado_en = null
   where telegram_chat_id = p_chat_id;
  get diagnostics v_b = row_count;
  return v_a + v_b;
end;
$$;

-- Solo el bot (llave de servicio) usa estas funciones
revoke all on function public.bot_reclamar_avisos(integer, boolean), public.bot_marcar_aviso(bigint, boolean, text),
  public.bot_reclamar_resumen(bigint), public.bot_reclamar_avisos_suscripcion(),
  public.bot_vincular(text, bigint, text), public.bot_desvincular(bigint)
  from public, anon, authenticated;
grant execute on function public.bot_reclamar_avisos(integer, boolean), public.bot_marcar_aviso(bigint, boolean, text),
  public.bot_reclamar_resumen(bigint), public.bot_reclamar_avisos_suscripcion(),
  public.bot_vincular(text, bigint, text), public.bot_desvincular(bigint)
  to service_role;

revoke all on function public.resolver_incidencia(bigint, integer, text),
  public.codigo_telegram_vendedor(), public.desconectar_telegram_vendedor(),
  public.codigo_telegram_cliente(bigint), public.desvincular_telegram_cliente(bigint)
  from public, anon;
grant execute on function public.resolver_incidencia(bigint, integer, text),
  public.codigo_telegram_vendedor(), public.desconectar_telegram_vendedor(),
  public.codigo_telegram_cliente(bigint), public.desvincular_telegram_cliente(bigint)
  to authenticated;

-- ---------------------------------------------------------------------
-- 6. RLS
-- ---------------------------------------------------------------------
alter table public.incidencias        enable row level security;
alter table public.ajustes_negocio    enable row level security;
alter table public.avisos_enviados    enable row level security;
alter table public.avisos_suscripcion enable row level security;
alter table public.avisos_resumenes   enable row level security;

revoke all on public.incidencias, public.ajustes_negocio, public.avisos_enviados,
              public.avisos_suscripcion, public.avisos_resumenes from anon;
revoke all on public.avisos_suscripcion, public.avisos_resumenes from authenticated;
revoke insert, update, delete on public.avisos_enviados from authenticated;

create policy "negocio lee incidencias" on public.incidencias for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer()));
create policy "negocio crea incidencias" on public.incidencias for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
create policy "negocio edita incidencias" on public.incidencias for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()))
  with check (negocio_id = (select privado.mi_negocio()));
create policy "negocio borra incidencias" on public.incidencias for delete to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir()));
revoke update on public.incidencias from authenticated;
grant update (tipo, descripcion, cuenta_id, suscripcion_id) on public.incidencias to authenticated;

-- ajustes: se leen siempre; se cambian solo los campos de la plantilla
revoke insert, update, delete on public.ajustes_negocio from authenticated;
grant update (nombre_visible, plantilla_aviso, dias_aviso, pago_texto,
              avisos_activos, avisar_clientes, aviso_correo)
  on public.ajustes_negocio to authenticated;
create policy "negocio lee sus ajustes" on public.ajustes_negocio for select to authenticated
  using (negocio_id = (select privado.mi_negocio()));
create policy "negocio cambia sus ajustes" on public.ajustes_negocio for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.es_vendedor_del_negocio()))
  with check (negocio_id = (select privado.mi_negocio()));

create policy "negocio ve sus avisos" on public.avisos_enviados for select to authenticated
  using (negocio_id = (select privado.mi_negocio()));
