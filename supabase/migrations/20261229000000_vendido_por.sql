-- =====================================================================
-- PANEL PROVENTAS — «Vendido por»
--
--   * creado_por  = quién registró la venta (automático, ya existía).
--   * vendido_por = de quién es la venta. Lo puede registrar un socio.
--   * Si no se indica: una renovación queda para el vendedor de la venta
--     anterior; una venta nueva, para quien la registra.
--   * Las ventas que ya existen quedan para quien las registró.
--   * El vendedor siempre es alguien activo del mismo negocio.
-- =====================================================================

alter table public.suscripciones
  add column vendido_por uuid references auth.users (id) on delete set null;

-- Sin triggers: si no, el historial anotaría un cambio por cada venta antigua
alter table public.suscripciones disable trigger user;
update public.suscripciones set vendido_por = creado_por where creado_por is not null;
alter table public.suscripciones enable trigger user;

create index suscripciones_vendido_por_idx on public.suscripciones (vendido_por);

create or replace function privado.fijar_vendedor()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.vendido_por is null then
    select s.vendido_por into new.vendido_por
      from public.suscripciones s
      join public.perfiles pf on pf.id = s.vendido_por
     where s.id = new.renovacion_de
       and pf.negocio_id = new.negocio_id and pf.activo;
    new.vendido_por := coalesce(new.vendido_por, auth.uid());
  elsif new.vendido_por is not null
        and (tg_op = 'INSERT' or new.vendido_por is distinct from old.vendido_por)
        and not exists (
          select 1 from public.perfiles
          where id = new.vendido_por and negocio_id = new.negocio_id and activo
        ) then
    raise exception 'El vendedor no es de este negocio' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger suscripciones_fijar_vendedor
  before insert or update of vendido_por on public.suscripciones
  for each row execute function privado.fijar_vendedor();

-- Solo id, nombre y si sigue activo: el resto del perfil sigue siendo privado
create or replace function public.vendedores_del_negocio()
returns table (id uuid, nombre text, activo boolean)
language sql stable security definer
set search_path = ''
as $$
  select pf.id, pf.nombre, pf.activo
  from public.perfiles pf
  where pf.negocio_id = (select privado.mi_negocio())
    and (select privado.puede_leer())
  order by pf.nombre;
$$;

revoke all on function public.vendedores_del_negocio() from public, anon;
grant execute on function public.vendedores_del_negocio() to authenticated;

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
  pl.logo_url as plataforma_logo,
  s.vendido_por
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
