-- =====================================================================
-- PANEL PROVENTAS — Equipo, roles y reportes completos
--
--   * Dueño (negocios.dueno_id): todo, y solo él invita, quita y paga.
--   * Socio: ve y cambia todo el negocio, con costos y ganancia.
--   * Vendedor: solo sus ventas y sus clientes. No ve costos, ganancia ni
--     proveedores, y no cambia catálogo ni cuentas.
--   * Tope de personas por negocio (3): dueño + activos + invitaciones
--     pendientes. La admin lo puede cambiar por negocio.
--   * Se entra por enlace: un solo correo, un solo uso, 7 días.
--   * Los totales de Reportes los suma la base: PostgREST entrega como
--     máximo 1000 filas y el navegador sumaba solo esas.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Rol dentro del negocio
-- ---------------------------------------------------------------------
alter table public.perfiles
  add column rol_negocio text not null default 'vendedor'
  check (rol_negocio in ('socio', 'vendedor'));

-- Quienes ya compartían un negocio veían todo: siguen igual
update public.perfiles set rol_negocio = 'socio';

alter table public.negocios
  add column max_personas smallint not null default 3 check (max_personas between 1 and 50);

-- ¿Ve todo su negocio? Dueño, socio, o la admin (en soporte, solo lectura)
create function privado.ve_todo()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles pf
    left join public.negocios n on n.id = pf.negocio_id
    where pf.id = (select auth.uid()) and pf.activo
      and (pf.rol_negocio = 'socio' or n.dueno_id = pf.id
           or (pf.rol = 'admin' and pf.negocio_id is null))
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Un vendedor solo ve y registra lo suyo
-- ---------------------------------------------------------------------
drop policy "negocio lee" on public.suscripciones;
drop policy "negocio crea" on public.suscripciones;
drop policy "negocio edita" on public.suscripciones;
create policy "negocio lee" on public.suscripciones for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())
         and ((select privado.ve_todo()) or vendido_por = (select auth.uid())));
create policy "negocio crea" on public.suscripciones for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
              and ((select privado.ve_todo()) or vendido_por = (select auth.uid())));
create policy "negocio edita" on public.suscripciones for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
         and ((select privado.ve_todo()) or vendido_por = (select auth.uid())))
  with check (negocio_id = (select privado.mi_negocio())
              and ((select privado.ve_todo()) or vendido_por = (select auth.uid())));

-- Clientes: los que registró o a los que les vendió. No los archiva.
drop policy "negocio lee" on public.clientes;
drop policy "negocio edita" on public.clientes;
drop policy "negocio borra" on public.clientes;
create policy "negocio lee" on public.clientes for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())
         and ((select privado.ve_todo()) or creado_por = (select auth.uid())
              or id in (select s.cliente_id from public.suscripciones s
                         where s.vendido_por = (select auth.uid()))));
create policy "negocio edita" on public.clientes for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
         and ((select privado.ve_todo()) or creado_por = (select auth.uid())
              or id in (select s.cliente_id from public.suscripciones s
                         where s.vendido_por = (select auth.uid()))))
  with check (negocio_id = (select privado.mi_negocio())
              and ((select privado.ve_todo()) or archivado_en is null));
create policy "negocio borra" on public.clientes for delete to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
         and (select privado.ve_todo()));

drop policy "negocio lee" on public.proveedores;
create policy "negocio lee" on public.proveedores for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())
         and (select privado.ve_todo()));

drop policy "negocio ve sus avisos" on public.avisos_enviados;
create policy "negocio ve sus avisos" on public.avisos_enviados for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.ve_todo()));

-- Incidencias de una venta: solo si esa venta es suya
drop policy "negocio lee incidencias" on public.incidencias;
drop policy "negocio crea incidencias" on public.incidencias;
drop policy "negocio edita incidencias" on public.incidencias;
drop policy "negocio borra incidencias" on public.incidencias;
create policy "negocio lee incidencias" on public.incidencias for select to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())
         and ((select privado.ve_todo()) or suscripcion_id is null or creado_por = (select auth.uid())
              or suscripcion_id in (select s.id from public.suscripciones s)));
create policy "negocio crea incidencias" on public.incidencias for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
              and ((select privado.ve_todo()) or suscripcion_id is null
                   or suscripcion_id in (select s.id from public.suscripciones s)));
create policy "negocio edita incidencias" on public.incidencias for update to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
         and (select privado.ve_todo()))
  with check (negocio_id = (select privado.mi_negocio()));
create policy "negocio borra incidencias" on public.incidencias for delete to authenticated
  using (negocio_id = (select privado.mi_negocio()) and (select privado.puede_escribir())
         and (select privado.ve_todo()));

-- Pagar a la plataforma es cosa del dueño
drop policy "ver mis pagos" on public.pagos;
drop policy "subir mi pago" on public.pagos;
create policy "ver mis pagos" on public.pagos for select to authenticated
  using ((negocio_id = (select privado.mi_negocio()) and (select privado.es_dueno()))
         or (select privado.es_admin()));
create policy "subir mi pago" on public.pagos for insert to authenticated
  with check (negocio_id = (select privado.mi_negocio()) and estado = 'pendiente'
              and (select privado.es_vendedor_del_negocio()) and (select privado.es_dueno()));
drop policy "vendedor sube su comprobante" on storage.objects;
drop policy "vendedor ve su comprobante" on storage.objects;
create policy "vendedor sube su comprobante" on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes'
              and (storage.foldername(name))[1] = (select privado.mi_negocio())::text
              and (select privado.es_vendedor_del_negocio()) and (select privado.es_dueno()));
create policy "vendedor ve su comprobante" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes'
         and (((storage.foldername(name))[1] = (select privado.mi_negocio())::text
               and (select privado.es_dueno()))
              or (select privado.es_admin())));

drop policy "vendedor sube sus logos" on storage.objects;
drop policy "vendedor cambia sus logos" on storage.objects;
drop policy "vendedor borra sus logos" on storage.objects;
create policy "vendedor sube sus logos" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos'
              and (storage.foldername(name))[1] = (select privado.mi_negocio())::text
              and (select privado.puede_escribir()) and (select privado.ve_todo()));
create policy "vendedor cambia sus logos" on storage.objects for update to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] = (select privado.mi_negocio())::text
         and (select privado.ve_todo()));
create policy "vendedor borra sus logos" on storage.objects for delete to authenticated
  using (bucket_id = 'logos'
         and (storage.foldername(name))[1] = (select privado.mi_negocio())::text
         and (select privado.ve_todo()));

-- Lo que un vendedor no puede cambiar ni por las funciones del panel
-- (crear cuenta, cambiar contraseña o PIN, resolver incidencias, Telegram).
create function privado.solo_gestores()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not privado.ve_todo() then
    raise exception 'Solo el dueño o un socio puede hacer este cambio' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['plataformas', 'productos', 'proveedores', 'cuentas', 'cuenta_perfiles']
  loop
    execute format('create trigger %1$s_solo_gestores before insert or update or delete
      on public.%1$I for each row execute function privado.solo_gestores()', t);
  end loop;
end;
$$;
create trigger ajustes_negocio_solo_gestores before update on public.ajustes_negocio
  for each row execute function privado.solo_gestores();
create trigger incidencias_solo_gestores before update on public.incidencias
  for each row when (old.estado is distinct from new.estado)
  execute function privado.solo_gestores();

-- El código que conecta el Telegram del negocio solo lo entrega su función
revoke select on public.ajustes_negocio from authenticated;
grant select (negocio_id, nombre_visible, plantilla_aviso, dias_aviso, pago_texto, avisos_activos,
              avisar_clientes, aviso_correo, telegram_chat_id, telegram_nombre, telegram_conectado_en, actualizado_en)
  on public.ajustes_negocio to authenticated;

create function privado.ve_cliente(p_cliente bigint)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select privado.ve_todo() or exists (
    select 1 from public.clientes c
    where c.id = p_cliente and c.negocio_id = privado.mi_negocio()
      and (c.creado_por = auth.uid() or exists (
        select 1 from public.suscripciones s
        where s.cliente_id = c.id and s.vendido_por = auth.uid()))
  );
$$;

-- Va antes que los demás triggers de la venta (orden alfabético)
create function privado.limitar_vendedor()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or privado.ve_todo() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.vendido_por := auth.uid();
    new.costo := null;            -- lo pone la base desde el catálogo
  else
    if new.vendido_por is distinct from old.vendido_por then
      raise exception 'Solo el dueño o un socio puede cambiar el vendedor' using errcode = '42501';
    end if;
    new.costo := old.costo;
  end if;

  -- Sin esto, bastaría adivinar un número para ver clientes o ventas de otro
  if (tg_op = 'INSERT' or new.cliente_id is distinct from old.cliente_id)
     and not privado.ve_cliente(new.cliente_id) then
    raise exception 'Ese cliente no es tuyo' using errcode = '42501';
  end if;
  if new.renovacion_de is not null
     and (tg_op = 'INSERT' or new.renovacion_de is distinct from old.renovacion_de)
     and not exists (select 1 from public.suscripciones
                      where id = new.renovacion_de and vendido_por = auth.uid()) then
    raise exception 'Solo puedes renovar tus ventas' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger suscripciones_alcance_vendedor
  before insert or update on public.suscripciones
  for each row execute function privado.limitar_vendedor();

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
   where id = p_cliente and negocio_id = privado.mi_negocio() and privado.ve_cliente(id);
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
   where id = p_cliente and negocio_id = privado.mi_negocio() and privado.ve_cliente(id);
end;
$$;

-- Incluye a quien ya no está si dejó ventas; un vendedor solo se ve a sí mismo
create or replace function public.vendedores_del_negocio()
returns table (id uuid, nombre text, activo boolean)
language sql stable security definer
set search_path = ''
as $$
  select pf.id, pf.nombre, pf.activo and pf.negocio_id is not distinct from n.id
  from (select privado.mi_negocio() as id) n
  join public.perfiles pf
    on pf.negocio_id = n.id
    or pf.id in (select s.vendido_por from public.suscripciones s where s.negocio_id = n.id)
  where (select privado.puede_leer())
    and ((select privado.ve_todo()) or pf.id = (select auth.uid()))
  order by pf.nombre;
$$;

-- ---------------------------------------------------------------------
-- 3. El costo no se lee directo de las tablas: ni la columna, ni filtrando
--    ni ordenando por ella. Una columna nueva en estas tablas necesita su
--    propio grant select.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  v_columnas text;
begin
  foreach t in array array['suscripciones', 'productos', 'cuentas']
  loop
    select string_agg(quote_ident(column_name), ', ') into v_columnas
      from information_schema.columns
     where table_schema = 'public' and table_name = t and column_name <> 'costo';
    execute format('revoke select on public.%I from authenticated', t);
    execute format('grant select (%s) on public.%I to authenticated', v_columnas, t);
  end loop;
end;
$$;

-- Lee productos.costo, que quien registra la venta ya no puede leer
alter function privado.completar_suscripcion() security definer;

-- Costos del catálogo y de las cuentas: { productos: {id: costo}, cuentas: {…} }
create function public.costos_del_negocio()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select case when privado.ve_todo() and privado.puede_leer() then jsonb_build_object(
    'productos', (select coalesce(jsonb_object_agg(id, costo), '{}') from public.productos
                   where negocio_id = privado.mi_negocio()),
    'cuentas',   (select coalesce(jsonb_object_agg(id, costo), '{}') from public.cuentas
                   where negocio_id = privado.mi_negocio())
  ) end;
$$;

create function privado.costo_venta(p_venta bigint)
returns numeric
language sql stable security definer
set search_path = ''
as $$
  select costo from public.suscripciones
  where id = p_venta and negocio_id = privado.mi_negocio()
    and privado.ve_todo() and privado.puede_leer();
$$;

create or replace view public.v_suscripciones with (security_invoker = true) as
select
  s.id,
  s.fecha_venta,
  s.fecha_inicio,
  s.fecha_fin,
  s.precio_venta,
  k.costo::numeric(10,2)            as costo,
  s.precio_venta - k.costo::numeric(10,2) as ganancia,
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
  pl.logo_url as plataforma_logo,
  s.vendido_por,
  s.cuenta_id,
  pr.nombre   as proveedor_nombre
from public.suscripciones s
join public.clientes    c  on c.id  = s.cliente_id
join public.productos   p  on p.id  = s.producto_id
join public.plataformas pl on pl.id = p.plataforma_id
left join public.cuentas     cu on cu.id = s.cuenta_id
left join public.proveedores pr on pr.id = cu.proveedor_id
cross join lateral (select (now() at time zone 'America/Lima')::date as hoy) d
cross join lateral (
  select exists (
    select 1 from public.suscripciones x
    where x.renovacion_de = s.id and not x.anulada
  ) as renovada
) r
cross join lateral (
  select case when (select privado.ve_todo()) then privado.costo_venta(s.id) end as costo
) k;

-- ---------------------------------------------------------------------
-- 4. Totales y reportes, sumados en la base
-- ---------------------------------------------------------------------

-- Las ventas no anuladas que ve quien llama; el costo, solo si ve todo
create function privado.ventas_visibles(p_desde date default null, p_hasta date default null)
returns table (id bigint, cliente_id bigint, producto_id bigint, cuenta_id bigint, vendido_por uuid,
               renovacion_de bigint, fecha_venta date, precio_venta numeric, costo numeric)
language sql stable security definer
set search_path = ''
as $$
  select s.id, s.cliente_id, s.producto_id, s.cuenta_id, s.vendido_por, s.renovacion_de,
         s.fecha_venta, s.precio_venta, case when (select privado.ve_todo()) then s.costo end
  from public.suscripciones s
  where s.negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())
    and ((select privado.ve_todo()) or s.vendido_por = (select auth.uid()))
    and not s.anulada
    and s.fecha_venta >= coalesce(p_desde, '-infinity') and s.fecha_venta <= coalesce(p_hasta, 'infinity');
$$;

create or replace view public.v_ingresos_mensuales with (security_invoker = true) as
with ventas as materialized (
  select * from privado.ventas_visibles()
),
limites as (
  select date_trunc('month', min(fecha_venta))::date                            as desde,
         date_trunc('month', (now() at time zone 'America/Lima'))::date         as hasta
  from ventas
),
meses as (
  select generate_series(desde, hasta, interval '1 month')::date as mes
  from limites
  where desde is not null
),
agregado as (
  select date_trunc('month', fecha_venta)::date as mes,
         count(*)                               as ventas,
         sum(precio_venta)                      as ingresos,
         sum(costo)                             as costos
  from ventas
  group by 1
),
serie as (
  select m.mes,
         coalesce(a.ventas, 0)       as ventas,
         coalesce(a.ingresos, 0)     as ingresos,
         case when (select privado.ve_todo()) then coalesce(a.costos, 0) end as costos
  from meses m
  left join agregado a using (mes)
)
select
  mes,
  ventas,
  ingresos,
  costos,
  ingresos - costos                                            as ganancia,
  lag(ingresos) over (order by mes)                            as ingresos_mes_anterior,
  lag(ventas)   over (order by mes)                            as ventas_mes_anterior,
  ingresos - lag(ingresos) over (order by mes)                 as diferencia,
  round(100.0 * (ingresos - lag(ingresos) over (order by mes))
        / nullif(lag(ingresos) over (order by mes), 0), 1)     as variacion_pct
from serie;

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
from privado.ventas_visibles() s
join public.productos   p  on p.id  = s.producto_id
join public.plataformas pl on pl.id = p.plataforma_id
group by 1, 2, 3, 4, 8;

create function public.reporte_ventas(p_desde date, p_hasta date)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  with v as materialized (
    select * from privado.ventas_visibles(p_desde, p_hasta)
  ),
  filas as (
    select v.precio_venta, v.precio_venta - v.costo as ganancia, g.*
    from v
    join public.productos   p  on p.id  = v.producto_id
    join public.plataformas pl on pl.id = p.plataforma_id
    left join public.cuentas     cu on cu.id = v.cuenta_id
    left join public.proveedores pr on pr.id = cu.proveedor_id
    cross join lateral (values
      ('plataformas', pl.id::text, pl.nombre, pl.color),
      ('origenes',
       coalesce(pr.id::text, case when v.cuenta_id is null then 'sin' else 'propias' end),
       coalesce(pr.nombre, case when v.cuenta_id is null then 'Sin cuenta asignada' else 'Cuentas propias' end),
       null),
      ('vendedores', coalesce(v.vendido_por::text, 'sin'), null, null)
    ) as g (grupo, clave, nombre, color)
  ),
  grupos as (
    select grupo, clave, nombre, color, count(*) as ventas,
           sum(precio_venta) as ingresos, sum(ganancia) as ganancia
    from filas
    where grupo <> 'origenes' or (select privado.ve_todo())   -- el vendedor no ve proveedores
    group by 1, 2, 3, 4
  ),
  mejores as (
    select v.cliente_id::text as clave, c.nombre, count(*) as ventas, sum(v.precio_venta) as ingresos
    from v join public.clientes c on c.id = v.cliente_id
    group by v.cliente_id, c.nombre
    order by ingresos desc, v.cliente_id
    limit 5
  ),
  -- De las que ya vencieron dentro del periodo, cuántas se renovaron
  terminadas as (
    select count(*) as total,
           count(*) filter (where exists (
             select 1 from public.suscripciones x
             where x.renovacion_de = s.id and not x.anulada)) as renovadas
    from public.suscripciones s
    where not s.anulada and s.fecha_fin >= p_desde
      and s.fecha_fin <= least(p_hasta, (now() at time zone 'America/Lima')::date - 1)
  )
  select jsonb_build_object(
    'ventas',       (select count(*) from v),
    'renovaciones', (select count(*) from v where renovacion_de is not null),
    'ingresos',     (select coalesce(sum(precio_venta), 0) from v),
    'ganancia',     case when (select privado.ve_todo())
                         then (select coalesce(sum(precio_venta - costo), 0) from v) end,
    'terminadas',   (select total from terminadas),
    'renovadas',    (select renovadas from terminadas),
    'clientes',     (select coalesce(jsonb_agg(m), '[]') from mejores m),
    'plataformas',  (select coalesce(jsonb_agg(g order by coalesce(ganancia, ingresos) desc), '[]')
                       from grupos g where grupo = 'plataformas'),
    'origenes',     (select coalesce(jsonb_agg(g order by coalesce(ganancia, ingresos) desc), '[]')
                       from grupos g where grupo = 'origenes'),
    'vendedores',   (select coalesce(jsonb_agg(g order by coalesce(ganancia, ingresos) desc), '[]')
                       from grupos g where grupo = 'vendedores')
  );
$$;

-- Quién usa hoy cada cuenta. Un vendedor debe saber que un perfil está
-- ocupado aunque lo vendiera otro (si no, lo vendería dos veces), pero sin
-- ver de quién es. Una fila JSON: sin tope de 1000.
create function public.ocupacion_cuentas()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'cuenta_id', s.cuenta_id, 'perfil_id', s.cuenta_perfil_id, 'fecha_fin', s.fecha_fin,
           'suscripcion_id', case when v.mia then s.id end,
           'cliente_id',     case when v.mia then c.id end,
           'cliente',        case when v.mia then c.nombre end,
           'telefono',       case when v.mia then c.telefono end
         ) order by s.fecha_fin desc, s.id desc), '[]')
  from public.suscripciones s
  join public.clientes c on c.id = s.cliente_id
  cross join lateral (
    select (select privado.ve_todo()) or s.vendido_por is not distinct from (select auth.uid()) as mia
  ) v
  where s.negocio_id = (select privado.mi_negocio()) and (select privado.puede_leer())
    and not s.anulada and s.cuenta_id is not null
    and s.fecha_fin >= (now() at time zone 'America/Lima')::date;
$$;

-- ---------------------------------------------------------------------
-- 5. Equipo e invitaciones
-- ---------------------------------------------------------------------
create table public.invitaciones (
  id           bigint generated always as identity primary key,
  negocio_id   bigint not null references public.negocios (id) on delete cascade,
  correo       text not null check (correo = lower(trim(correo)) and correo like '%_@_%'),
  rol_negocio  text not null check (rol_negocio in ('socio', 'vendedor')),
  token_hash   bytea not null unique,        -- nunca se guarda el enlace, solo su huella
  creada_por   uuid references auth.users (id) on delete set null,
  creada_en    timestamptz not null default now(),
  vence_en     timestamptz not null default now() + interval '7 days'
);
create index invitaciones_negocio_idx on public.invitaciones (negocio_id);
-- Aceptar, cancelar o reemplazar borra la fila: por eso sirve una sola vez.

alter table public.invitaciones enable row level security;
revoke all on public.invitaciones from anon, authenticated;   -- solo por funciones

create function privado.exigir_dueno()
returns bigint
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not privado.es_dueno() or not privado.puede_escribir() then
    raise exception 'Solo el dueño, con la suscripción al día, puede cambiar el equipo' using errcode = '42501';
  end if;
  return privado.mi_negocio();
end;
$$;

-- Falla si no queda lugar. Bloquea el negocio: dos cambios a la vez no
-- pueden pasarse del tope.
create function privado.exigir_cupo(p_negocio bigint, p_sin_correo text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_max smallint;
begin
  select max_personas into v_max from public.negocios where id = p_negocio for update;
  if (select count(*) from public.perfiles where negocio_id = p_negocio and activo)
     + (select count(*) from public.invitaciones
         where negocio_id = p_negocio and vence_en > now() and correo is distinct from p_sin_correo)
     >= v_max then
    raise exception 'Tu negocio ya llegó a su máximo de % personas', v_max using errcode = 'P0001';
  end if;
end;
$$;

create function public.mi_equipo()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'max', n.max_personas,
    'personas', (
      select jsonb_agg(jsonb_build_object(
               'id', pf.id, 'nombre', pf.nombre, 'correo', u.email, 'activo', pf.activo,
               'rol', case when pf.id = n.dueno_id then 'dueno' else pf.rol_negocio end)
             order by pf.id = n.dueno_id desc, pf.activo desc, pf.nombre)
      from public.perfiles pf join auth.users u on u.id = pf.id
      where pf.negocio_id = n.id),
    'invitaciones', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', i.id, 'correo', i.correo, 'rol', i.rol_negocio, 'vence_en', i.vence_en)
             order by i.creada_en), '[]')
      from public.invitaciones i where i.negocio_id = n.id and i.vence_en > now()))
  from public.negocios n
  where n.id = privado.mi_negocio() and n.dueno_id = auth.uid();
$$;

-- Devuelve el código del enlace una sola vez. Invitar otra vez al mismo
-- correo reemplaza el enlace anterior.
create function public.invitar_persona(p_correo text, p_rol text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_negocio bigint := privado.exigir_dueno();
  v_correo  text := lower(trim(p_correo));
  v_token   text := 'i' || replace(gen_random_uuid()::text, '-', '');
begin
  perform privado.exigir_cupo(v_negocio, v_correo);
  if exists (select 1 from public.perfiles pf join auth.users u on u.id = pf.id
              where pf.negocio_id = v_negocio and pf.activo and lower(u.email) = v_correo) then
    raise exception 'Esa persona ya está en tu equipo';
  end if;

  delete from public.invitaciones
   where negocio_id = v_negocio and (correo = v_correo or vence_en <= now());
  insert into public.invitaciones (negocio_id, correo, rol_negocio, token_hash, creada_por)
  values (v_negocio, v_correo, p_rol, sha256(v_token::bytea), auth.uid());
  return v_token;
end;
$$;

create function public.cancelar_invitacion(p_id bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_negocio bigint := privado.exigir_dueno();
begin
  delete from public.invitaciones where id = p_id and negocio_id = v_negocio;
end;
$$;

-- Cambia el rol, quita (p_activo = false) o reactiva a alguien del equipo
create function public.cambiar_persona(p_persona uuid, p_rol text default null, p_activo boolean default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_negocio bigint := privado.exigir_dueno();
begin
  if p_persona = auth.uid() then
    raise exception 'El dueño no puede quitarse ni cambiar su rol';
  end if;
  if p_activo and not exists (select 1 from public.perfiles
                               where id = p_persona and negocio_id = v_negocio and activo) then
    perform privado.exigir_cupo(v_negocio);
  end if;
  update public.perfiles
     set rol_negocio = coalesce(p_rol, rol_negocio), activo = coalesce(p_activo, activo)
   where id = p_persona and negocio_id = v_negocio;
  if not found then
    raise exception 'Esa persona no está en tu equipo';
  end if;
end;
$$;

-- Lo que muestra el enlace antes de entrar (sirve sin sesión)
create function public.ver_invitacion(p_token text)
returns table (negocio text, correo text, rol text)
language sql stable security definer
set search_path = ''
as $$
  select n.nombre, i.correo, i.rol_negocio
  from public.invitaciones i join public.negocios n on n.id = i.negocio_id
  where i.token_hash = sha256(p_token::bytea) and i.vence_en > now();
$$;

-- Gasta la invitación (o falla) y devuelve a qué negocio y rol da acceso
create function privado.usar_invitacion(p_token text, p_correo text)
returns public.invitaciones
language plpgsql security definer
set search_path = ''
as $$
declare
  v_inv public.invitaciones;
begin
  select * into v_inv from public.invitaciones
   where token_hash = sha256(p_token::bytea) and vence_en > now();
  if not found then
    raise exception 'La invitación venció o ya se usó. Pide otra.';
  end if;
  if v_inv.correo <> lower(trim(p_correo)) then
    raise exception 'Esta invitación es para otro correo' using errcode = '42501';
  end if;
  perform privado.exigir_cupo(v_inv.negocio_id, v_inv.correo);
  delete from public.invitaciones where id = v_inv.id;
  if not found then
    raise exception 'La invitación ya se usó. Pide otra.';
  end if;
  return v_inv;
end;
$$;

-- Para quien ya tiene cuenta. Una persona está en un solo negocio: si el
-- suyo está vacío, se borra; si tiene datos, no puede entrar a otro.
create function public.aceptar_invitacion(p_token text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_perfil public.perfiles;
  v_inv    public.invitaciones;
  v_propio bigint;
begin
  select * into v_perfil from public.perfiles where id = auth.uid() for update;
  if not found or v_perfil.rol = 'admin' then
    raise exception 'Esta cuenta no puede unirse a un negocio' using errcode = '42501';
  end if;

  select id into v_propio from public.negocios n
   where n.id = v_perfil.negocio_id and n.dueno_id = v_perfil.id for update;
  if v_propio is null then
    -- Un ex integrante (inactivo) sí puede entrar a otro equipo
    if v_perfil.negocio_id is not null and v_perfil.activo then
      raise exception 'Ya perteneces a otro negocio. Usa otro correo o pide que te quiten de ese equipo.';
    end if;
  elsif not v_perfil.activo
     or exists (select 1 from public.negocios where id = v_propio and (exento or suspendido or pagado_hasta is not null))
     or exists (select 1 from public.perfiles      where negocio_id = v_propio and id <> v_perfil.id)
     or exists (select 1 from public.clientes      where negocio_id = v_propio)
     or exists (select 1 from public.productos     where negocio_id = v_propio)
     or exists (select 1 from public.cuentas       where negocio_id = v_propio)
     or exists (select 1 from public.proveedores   where negocio_id = v_propio)
     or exists (select 1 from public.plataformas   where negocio_id = v_propio)
     or exists (select 1 from public.incidencias   where negocio_id = v_propio)
     or exists (select 1 from public.pagos         where negocio_id = v_propio) then
    raise exception 'Ya tienes tu propio negocio con datos. Usa otro correo para entrar a este equipo.';
  end if;

  v_inv := privado.usar_invitacion(p_token, (select email from auth.users where id = auth.uid()));
  update public.perfiles
     set negocio_id = v_inv.negocio_id, rol_negocio = v_inv.rol_negocio, activo = true
   where id = v_perfil.id;
  if v_propio is not null then
    delete from public.negocios where id = v_propio;
  end if;
end;
$$;

-- Registro: con una invitación entra a ese negocio; sin ella, nace el suyo
create or replace function privado.crear_perfil()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_negocio bigint;
  v_nombre  text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''),
                             split_part(new.email, '@', 1));
  v_token   text := nullif(new.raw_user_meta_data ->> 'invitacion', '');
  v_inv     public.invitaciones;
  v_dias    smallint;
begin
  if v_token is not null then
    v_inv := privado.usar_invitacion(v_token, new.email);
    insert into public.perfiles (id, nombre, rol, activo, negocio_id, rol_negocio)
    values (new.id, v_nombre, 'vendedor', true, v_inv.negocio_id, v_inv.rol_negocio);
    return new;
  end if;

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

create function public.admin_cambiar_max_personas(p_negocio bigint, p_max integer)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if p_max is null or p_max not between 1 and 50 then
    raise exception 'Elige entre 1 y 50 personas';
  end if;
  update public.negocios set max_personas = p_max where id = p_negocio;
  if not found then
    raise exception 'El negocio no existe';
  end if;
  insert into public.admin_acciones (negocio_id, accion, detalle)
  values (p_negocio, 'max_personas', p_max || ' personas');
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Quién puede llamar a cada función
-- ---------------------------------------------------------------------
revoke all on function
  privado.ve_todo(), privado.ve_cliente(bigint), privado.costo_venta(bigint),
  privado.ventas_visibles(date, date),
  privado.exigir_dueno(), privado.exigir_cupo(bigint, text), privado.usar_invitacion(text, text),
  public.costos_del_negocio(), public.reporte_ventas(date, date), public.ocupacion_cuentas(),
  public.mi_equipo(), public.invitar_persona(text, text), public.cancelar_invitacion(bigint),
  public.cambiar_persona(uuid, text, boolean), public.ver_invitacion(text),
  public.aceptar_invitacion(text), public.admin_cambiar_max_personas(bigint, integer)
  from public, anon, authenticated;
grant execute on function
  privado.ve_todo(), privado.costo_venta(bigint), privado.ventas_visibles(date, date),
  public.costos_del_negocio(), public.reporte_ventas(date, date), public.ocupacion_cuentas(),
  public.mi_equipo(), public.invitar_persona(text, text), public.cancelar_invitacion(bigint),
  public.cambiar_persona(uuid, text, boolean), public.ver_invitacion(text),
  public.aceptar_invitacion(text), public.admin_cambiar_max_personas(bigint, integer)
  to authenticated;
grant execute on function public.ver_invitacion(text) to anon;
