-- =====================================================================
-- NOTA (2026-12-20): este script es para el esquema ANTERIOR a la fase 1 (un solo negocio).
-- Ya se usó; no lo vuelvas a ejecutar después de aplicar las migraciones del 20261220.
-- PANEL PROVENTAS — Pasar los datos de la app anterior (PRO VENTAS GC)
--
-- Se ejecuta UNA SOLA VEZ en el SQL Editor, después de aplicar todas las
-- migraciones de PANEL PROVENTAS. Funciona de dos maneras:
--
--   A) En el MISMO proyecto de la app anterior (recomendado si quieres
--      conservarlo): lee directo de subscriptions, subscription_renewals,
--      clients, products y providers. No cambia esas tablas, así que la app
--      anterior sigue funcionando.
--   B) En un proyecto NUEVO: lee de tablas importadas desde CSV con los
--      nombres antes_subscriptions, antes_subscription_renewals,
--      antes_clients, antes_products y antes_providers.
--
-- Ver docs/MIGRACION_DATOS.md.
--
-- Qué hace:
--   * Plataformas: una por cada servicio distinto (sin duplicar por
--     mayúsculas) y les agrega los datos de acceso que usan las cuentas.
--   * Proveedores, clientes y productos.
--   * Cuentas: agrupa las ventas que comparten plataforma y correo/usuario
--     en una sola cuenta, con sus perfiles. Contraseñas y PIN quedan
--     cifrados en Vault.
--   * Ventas: cada periodo vendido es una venta. Con historial de
--     renovaciones, cada renovación es una venta enlazada a la anterior.
--     Montos en USDT se pasan a soles con el tipo de cambio guardado.
--   * Perfiles del panel para los usuarios que ya existen en Auth, todos
--     inactivos: activa los tuyos al final.
--
-- Todo corre en una transacción: si algo falla, no se guarda nada.
-- =====================================================================

begin;

-- Origen de los datos: vistas temporales src_* con las columnas que usa el
-- script. Una columna que no exista llega vacía; una tabla que no exista,
-- sin filas.
do $origen$
declare
  t      record;
  v_tab  text;
  v_cols text;
  v_sel  text;
begin
  for t in
    select * from (values
      ('subscriptions', array['id','client_name','phone','service','username_email','password','profile','pin',
        'access_url','sale_price','cost','provider','start_date','expiry_date','provider_expiry_date','notes',
        'created_at','sale_price_currency','cost_currency','sale_price_exchange_rate','cost_exchange_rate',
        'archived_at','client_id','product_id','provider_id']),
      ('subscription_renewals', array['id','subscription_id','type','previous_expiry_date','new_expiry_date',
        'period_value','period_unit','sale_price','sale_currency','sale_exchange_rate','cost','cost_currency',
        'cost_exchange_rate','created_at','sale_amount_pen','cost_amount_pen','start_date']),
      ('clients',   array['id','name','phone','notes']),
      ('products',  array['id','name','sale_price','currency','default_period_value','default_period_unit',
        'default_cost','provider_id']),
      ('providers', array['id','name','website','whatsapp','telegram','notes'])
    ) as x(nombre, columnas)
  loop
    -- Manera A (mismo proyecto) si existe la tabla original; si no, manera B (CSV)
    v_tab := case
      when to_regclass('public.' || t.nombre) is not null then t.nombre
      when to_regclass('public.antes_' || t.nombre) is not null then 'antes_' || t.nombre
    end;

    select string_agg(
             case when exists (
               select 1 from information_schema.columns
               where table_schema = 'public' and table_name = v_tab and column_name = c
             ) then format('%I::text as %I', c, c)
             else format('null::text as %I', c) end, ', ')
      into v_sel
      from unnest(t.columnas) c;

    if v_tab is null then
      if t.nombre = 'subscriptions' then
        raise exception 'No encuentro ni subscriptions ni antes_subscriptions. Ejecuta el script en el proyecto de la app anterior, o importa primero el CSV como antes_subscriptions.';
      end if;
      execute format('create temp view src_%s as select %s where false', t.nombre, v_sel);
    else
      execute format('create temp view src_%s as select %s from public.%I', t.nombre, v_sel, v_tab);
    end if;
  end loop;
end
$origen$;

do $migracion$
declare
  r           record;
  v_id        bigint;
  v_prev      bigint;
  v_inicio    date;
  v_fin       date;
begin
  if exists (select 1 from public.suscripciones) or exists (select 1 from public.cuentas) then
    raise exception 'El proyecto nuevo ya tiene ventas o cuentas. Este script es para pasar los datos una sola vez, a una base sin ventas.';
  end if;

  -- -------------------------------------------------------------------
  -- 0. Datos de origen normalizados (aceptan columnas de texto o tipadas)
  -- -------------------------------------------------------------------
  create temp table m_prod on commit drop as
  select id::text                                        as old_id,
         nullif(trim(name::text), '')                    as nombre,
         nullif(sale_price::text, '')::numeric           as precio,
         coalesce(nullif(currency::text, ''), 'PEN')     as moneda,
         nullif(default_period_value::text, '')::int     as periodo,
         lower(nullif(default_period_unit::text, ''))    as unidad,
         nullif(default_cost::text, '')::numeric         as costo,
         nullif(provider_id::text, '')                   as provider_id
  from src_products;

  create temp table m_sub on commit drop as
  select s.id::text                                               as old_id,
         nullif(trim(s.client_name::text), '')                    as cliente_nombre,
         nullif(trim(s.phone::text), '')                          as telefono,
         nullif(trim(s.service::text), '')                        as servicio,
         nullif(trim(s.username_email::text), '')                 as acceso,
         nullif(s.password::text, '')                             as contrasena,
         nullif(trim(s.profile::text), '')                        as perfil,
         nullif(trim(s.pin::text), '')                            as pin,
         nullif(trim(s.access_url::text), '')                     as enlace,
         coalesce(nullif(s.sale_price::text, '')::numeric, 0)     as precio,
         coalesce(nullif(s.cost::text, '')::numeric, 0)           as costo,
         coalesce(nullif(s.sale_price_currency::text, ''), 'PEN') as moneda_precio,
         nullif(s.sale_price_exchange_rate::text, '')::numeric    as tc_precio,
         coalesce(nullif(s.cost_currency::text, ''), 'PEN')       as moneda_costo,
         nullif(s.cost_exchange_rate::text, '')::numeric          as tc_costo,
         nullif(trim(s.provider::text), '')                       as proveedor_texto,
         nullif(s.provider_id::text, '')                          as provider_id,
         nullif(s.start_date::text, '')::date                     as inicio,
         nullif(s.expiry_date::text, '')::date                    as fin,
         nullif(s.provider_expiry_date::text, '')::date           as fin_proveedor,
         nullif(trim(s.notes::text), '')                          as notas,
         coalesce(nullif(s.created_at::text, '')::timestamptz, now()) as creado,
         nullif(s.archived_at::text, '') is not null              as archivada,
         nullif(s.client_id::text, '')                            as client_id,
         nullif(s.product_id::text, '')                           as product_id,
         null::bigint as plataforma_id, null::bigint as producto_id,
         null::bigint as cliente_id,    null::bigint as proveedor_id,
         null::bigint as cuenta_id,     null::bigint as perfil_id,
         null::text   as plataforma_nombre
  from src_subscriptions s;

  update m_sub s
     set plataforma_nombre = coalesce(
           s.servicio,
           (select p.nombre from m_prod p where p.old_id = s.product_id),
           'Sin plataforma');

  create temp table m_ren on commit drop as
  select nullif(ren.subscription_id::text, '')                       as sub_id,
         lower(nullif(ren.type::text, ''))                           as tipo,
         nullif(ren.previous_expiry_date::text, '')::date            as fin_anterior,
         nullif(ren.new_expiry_date::text, '')::date                 as fin,
         nullif(ren.period_value::text, '')::int                     as periodo,
         lower(nullif(ren.period_unit::text, ''))                    as unidad,
         nullif(ren.start_date::text, '')::date                      as inicio,
         coalesce(nullif(ren.sale_amount_pen::text, '')::numeric,
                  case when upper(coalesce(ren.sale_currency::text, 'PEN')) = 'USDT'
                            and nullif(ren.sale_exchange_rate::text, '') is not null
                       then round(ren.sale_price::text::numeric * ren.sale_exchange_rate::text::numeric, 2)
                       else nullif(ren.sale_price::text, '')::numeric end, 0) as precio,
         coalesce(nullif(ren.cost_amount_pen::text, '')::numeric,
                  case when upper(coalesce(ren.cost_currency::text, 'PEN')) = 'USDT'
                            and nullif(ren.cost_exchange_rate::text, '') is not null
                       then round(ren.cost::text::numeric * ren.cost_exchange_rate::text::numeric, 2)
                       else nullif(ren.cost::text, '')::numeric end, 0)       as costo,
         coalesce(nullif(ren.created_at::text, '')::timestamptz, now())       as creado
  from src_subscription_renewals ren;

  -- Perfiles del panel para usuarios de Auth que aún no tienen (inactivos)
  insert into public.perfiles (id, nombre, activo)
  select u.id, coalesce(u.raw_user_meta_data ->> 'nombre', split_part(u.email, '@', 1)), false
  from auth.users u
  on conflict (id) do nothing;

  -- -------------------------------------------------------------------
  -- 1. Plataformas (sin duplicar por mayúsculas) y sus datos de acceso
  -- -------------------------------------------------------------------
  insert into public.plataformas (nombre)
  select distinct on (lower(plataforma_nombre)) plataforma_nombre
  from (
    select plataforma_nombre, count(*) as n
    from m_sub group by plataforma_nombre
  ) t
  where not exists (
    select 1 from public.plataformas pl where lower(pl.nombre) = lower(t.plataforma_nombre)
  )
  order by lower(plataforma_nombre), n desc;

  update m_sub s set plataforma_id = pl.id
    from public.plataformas pl
   where lower(pl.nombre) = lower(s.plataforma_nombre);

  update public.plataformas pl
     set campos_acceso = (
       select array(
         select distinct c from unnest(pl.campos_acceso || u.campos) c
         order by c
       )
     )
    from (
      select plataforma_id,
             array_remove(array[
               case when bool_or(acceso like '%@%')     then 'correo'     end,
               case when bool_or(acceso not like '%@%') then 'usuario'    end,
               case when bool_or(contrasena is not null) then 'contrasena' end,
               case when bool_or(perfil is not null)    then 'perfil'     end,
               case when bool_or(pin is not null)       then 'pin'        end,
               case when bool_or(enlace is not null)    then 'enlace'     end
             ], null) as campos
      from m_sub group by plataforma_id
    ) u
   where u.plataforma_id = pl.id;

  -- -------------------------------------------------------------------
  -- 2. Proveedores
  -- -------------------------------------------------------------------
  insert into public.proveedores (nombre, whatsapp, notas)
  select distinct on (lower(trim(p.name::text)))
         trim(p.name::text),
         nullif(trim(p.whatsapp::text), ''),
         nullif(concat_ws(E'\n',
           nullif(trim(p.notes::text), ''),
           'Web: '      || nullif(trim(p.website::text), ''),
           'Telegram: ' || nullif(trim(p.telegram::text), '')), '')
  from src_providers p
  where nullif(trim(p.name::text), '') is not null
    and not exists (select 1 from public.proveedores x where lower(trim(x.nombre)) = lower(trim(p.name::text)));

  insert into public.proveedores (nombre)
  select distinct on (lower(proveedor_texto)) proveedor_texto
  from m_sub
  where proveedor_texto is not null
    and not exists (select 1 from public.proveedores x where lower(trim(x.nombre)) = lower(proveedor_texto));

  update m_sub s set proveedor_id = x.id
    from src_providers p
    join public.proveedores x on lower(trim(x.nombre)) = lower(trim(p.name::text))
   where p.id::text = s.provider_id;
  update m_sub s set proveedor_id = x.id
    from public.proveedores x
   where s.proveedor_id is null and lower(trim(x.nombre)) = lower(s.proveedor_texto);

  -- -------------------------------------------------------------------
  -- 3. Clientes
  -- -------------------------------------------------------------------
  create temp table m_cli (old_id text, cliente_id bigint) on commit drop;

  for r in
    select c.id::text as old_id, trim(c.name::text) as nombre,
           nullif(trim(c.phone::text), '') as telefono,
           nullif(trim(c.notes::text), '') as notas
    from src_clients c
    where nullif(trim(c.name::text), '') is not null
  loop
    insert into public.clientes (nombre, telefono, notas, creado_por)
    values (r.nombre, r.telefono, r.notas, null)
    returning id into v_id;
    insert into m_cli values (r.old_id, v_id);
  end loop;

  update m_sub s set cliente_id = m.cliente_id
    from m_cli m where m.old_id = s.client_id;

  -- Ventas sin cliente enlazado: un cliente por nombre y teléfono
  for r in
    select distinct on (lower(coalesce(cliente_nombre, 'Cliente sin nombre')), coalesce(telefono, ''))
           coalesce(cliente_nombre, 'Cliente sin nombre') as nombre, telefono
    from m_sub where cliente_id is null
    order by lower(coalesce(cliente_nombre, 'Cliente sin nombre')), coalesce(telefono, ''), creado desc
  loop
    insert into public.clientes (nombre, telefono, creado_por)
    values (r.nombre, r.telefono, null)
    returning id into v_id;
    update m_sub
       set cliente_id = v_id
     where cliente_id is null
       and lower(coalesce(cliente_nombre, 'Cliente sin nombre')) = lower(r.nombre)
       and coalesce(telefono, '') = coalesce(r.telefono, '');
  end loop;

  -- -------------------------------------------------------------------
  -- 4. Productos (uno por plataforma y nombre del producto anterior)
  -- -------------------------------------------------------------------
  insert into public.productos (plataforma_id, nombre, duracion_meses, precio_venta, costo)
  select distinct on (s.plataforma_id, coalesce(p.nombre, 'Venta migrada'))
         s.plataforma_id,
         coalesce(p.nombre, 'Venta migrada'),
         greatest(1, least(24, case when p.unidad like 'month%' then coalesce(p.periodo, 1) else 1 end)),
         greatest(0, coalesce(p.precio, s.precio)),
         greatest(0, coalesce(p.costo, s.costo))
  from m_sub s
  left join m_prod p on p.old_id = s.product_id
  order by s.plataforma_id, coalesce(p.nombre, 'Venta migrada'), s.creado desc
  on conflict (plataforma_id, nombre) do nothing;

  update m_sub s set producto_id = pr.id
    from m_prod p, public.productos pr
   where p.old_id = s.product_id
     and pr.plataforma_id = s.plataforma_id and pr.nombre = p.nombre;
  update m_sub s set producto_id = pr.id
    from public.productos pr
   where s.producto_id is null
     and pr.plataforma_id = s.plataforma_id and pr.nombre = 'Venta migrada';

  -- -------------------------------------------------------------------
  -- 5. Cuentas y perfiles (contraseñas y PIN cifrados)
  -- -------------------------------------------------------------------
  for r in
    -- Por cada cuenta, el dato más reciente que no esté vacío
    select g.plataforma_id, g.clave,
           (array_agg(g.acceso       order by g.creado desc) filter (where g.acceso is not null))[1]       as acceso,
           (array_agg(g.contrasena   order by g.creado desc) filter (where g.contrasena is not null))[1]   as contrasena,
           (array_agg(g.enlace       order by g.creado desc) filter (where g.enlace is not null))[1]       as enlace,
           (array_agg(g.proveedor_id order by g.creado desc) filter (where g.proveedor_id is not null))[1] as proveedor_id
    from (
      select *, coalesce(lower(acceso), 'venta:' || old_id) as clave
      from m_sub
      where acceso is not null or contrasena is not null or perfil is not null
         or pin is not null or enlace is not null
    ) g
    group by g.plataforma_id, g.clave
  loop
    insert into public.cuentas (plataforma_id, proveedor_id, correo, usuario, enlace, fecha_vencimiento, creado_por)
    values (
      r.plataforma_id, r.proveedor_id,
      case when r.acceso like '%@%' then r.acceso end,
      case when r.acceso not like '%@%' then r.acceso end,
      r.enlace,
      (select max(fin_proveedor) from m_sub x
        where x.plataforma_id = r.plataforma_id
          and coalesce(lower(x.acceso), 'venta:' || x.old_id) = r.clave),
      null
    )
    returning id into v_id;

    update public.cuentas
       set contrasena_secreto = privado.fijar_secreto(null, r.contrasena)
     where id = v_id;

    update m_sub x set cuenta_id = v_id
     where x.plataforma_id = r.plataforma_id
       and coalesce(lower(x.acceso), 'venta:' || x.old_id) = r.clave;
  end loop;

  for r in
    select distinct on (cuenta_id, lower(perfil)) cuenta_id, perfil, pin
    from m_sub
    where cuenta_id is not null and perfil is not null
    order by cuenta_id, lower(perfil), (pin is null), creado desc
  loop
    insert into public.cuenta_perfiles (cuenta_id, nombre)
    values (r.cuenta_id, r.perfil)
    returning id into v_id;

    update public.cuenta_perfiles
       set pin_secreto = privado.fijar_secreto(null, r.pin)
     where id = v_id;

    update m_sub set perfil_id = v_id
     where cuenta_id = r.cuenta_id and lower(perfil) = lower(r.perfil);
  end loop;

  -- PIN sin nombre de perfil: se guarda en un perfil «Principal»
  for r in
    select distinct on (cuenta_id) cuenta_id, pin
    from m_sub
    where cuenta_id is not null and perfil is null and pin is not null
    order by cuenta_id, creado desc
  loop
    insert into public.cuenta_perfiles (cuenta_id, nombre)
    values (r.cuenta_id, 'Principal')
    on conflict (cuenta_id, nombre) do nothing
    returning id into v_id;

    if v_id is not null then
      update public.cuenta_perfiles
         set pin_secreto = privado.fijar_secreto(null, r.pin)
       where id = v_id;
      update m_sub set perfil_id = v_id
       where cuenta_id = r.cuenta_id and perfil is null and pin is not null;
    end if;
  end loop;

  -- -------------------------------------------------------------------
  -- 6. Ventas: cada periodo vendido es una venta
  -- -------------------------------------------------------------------
  for r in select * from m_sub order by creado loop
    v_prev := null;

    if not exists (select 1 from m_ren where sub_id = r.old_id) then
      -- Sin historial: una sola venta con el periodo actual
      v_fin    := coalesce(r.fin, coalesce(r.inicio, (r.creado at time zone 'America/Lima')::date) + 30);
      v_inicio := coalesce(r.inicio, (r.creado at time zone 'America/Lima')::date);
      if v_fin <= v_inicio then v_inicio := v_fin - 1; end if;

      insert into public.suscripciones (
        cliente_id, producto_id, fecha_venta, fecha_inicio, fecha_fin,
        precio_venta, costo, notas, cuenta_id, cuenta_perfil_id, creado_por, creado_en
      ) values (
        r.cliente_id, r.producto_id, (r.creado at time zone 'America/Lima')::date,
        v_inicio, v_fin,
        case when upper(r.moneda_precio) = 'USDT' and r.tc_precio is not null
             then round(r.precio * r.tc_precio, 2) else r.precio end,
        case when upper(r.moneda_costo) = 'USDT' and r.tc_costo is not null
             then round(r.costo * r.tc_costo, 2) else r.costo end,
        nullif(concat_ws(E'\n', r.notas,
          case when r.archivada then 'Archivada en la app anterior.' end), ''),
        r.cuenta_id, r.perfil_id, null, r.creado
      );
    else
      -- Historial: si falta el registro inicial, se arma con la venta original
      if not exists (select 1 from m_ren where sub_id = r.old_id and tipo = 'initial') then
        v_fin := (select fin_anterior from m_ren where sub_id = r.old_id order by creado limit 1);
        v_inicio := coalesce(r.inicio, (r.creado at time zone 'America/Lima')::date);
        if v_fin is not null then
          if v_fin <= v_inicio then v_inicio := v_fin - 1; end if;
          insert into public.suscripciones (
            cliente_id, producto_id, fecha_venta, fecha_inicio, fecha_fin,
            precio_venta, costo, notas, cuenta_id, cuenta_perfil_id, creado_por, creado_en
          ) values (
            r.cliente_id, r.producto_id, (r.creado at time zone 'America/Lima')::date,
            v_inicio, v_fin, r.precio, r.costo, r.notas, r.cuenta_id, r.perfil_id, null, r.creado
          ) returning id into v_prev;
        end if;
      end if;

      declare
        h record;
      begin
        for h in select * from m_ren where sub_id = r.old_id
                 order by (tipo <> 'initial'), creado
        loop
          v_fin := h.fin;
          v_inicio := coalesce(
            h.inicio,
            case when h.tipo = 'initial' then coalesce(r.inicio, (h.creado at time zone 'America/Lima')::date) end,
            case when h.periodo is not null and h.unidad like 'month%'
                 then (h.fin - make_interval(months => h.periodo))::date
                 when h.periodo is not null and h.unidad like 'day%'
                 then h.fin - h.periodo end,
            h.fin_anterior,
            (h.creado at time zone 'America/Lima')::date
          );
          if v_fin <= v_inicio then v_inicio := v_fin - 1; end if;

          insert into public.suscripciones (
            cliente_id, producto_id, fecha_venta, fecha_inicio, fecha_fin,
            precio_venta, costo, renovacion_de, notas, cuenta_id, cuenta_perfil_id,
            creado_por, creado_en
          ) values (
            r.cliente_id, r.producto_id, (h.creado at time zone 'America/Lima')::date,
            v_inicio, v_fin, greatest(0, h.precio), greatest(0, h.costo), v_prev,
            case when v_prev is null then nullif(concat_ws(E'\n', r.notas,
              case when r.archivada then 'Archivada en la app anterior.' end), '') end,
            r.cuenta_id, r.perfil_id, null, h.creado
          ) returning id into v_prev;
        end loop;
      end;
    end if;
  end loop;
end
$migracion$;

-- Resumen para comparar con la app anterior
select 'Ventas originales (app anterior)'  as dato, count(*)::text as valor from src_subscriptions
union all select 'Renovaciones registradas (app anterior)', count(*)::text from src_subscription_renewals where type::text = 'renewal'
union all select 'Ventas creadas', count(*)::text from public.suscripciones
union all select 'Clientes creados', count(*)::text from public.clientes
union all select 'Cuentas creadas', count(*)::text from public.cuentas
union all select 'Perfiles creados', count(*)::text from public.cuenta_perfiles
union all select 'Ingresos totales (S/)', coalesce(sum(precio_venta), 0)::text from public.suscripciones
union all select 'Montos en USDT sin tipo de cambio (revisar)', count(*)::text
  from src_subscriptions
  where (upper(coalesce(sale_price_currency::text, 'PEN')) = 'USDT' and nullif(sale_price_exchange_rate::text, '') is null)
     or (upper(coalesce(cost_currency::text, 'PEN')) = 'USDT' and nullif(cost_exchange_rate::text, '') is null);

commit;
