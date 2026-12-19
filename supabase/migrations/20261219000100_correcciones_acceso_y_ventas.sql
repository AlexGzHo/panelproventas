-- =====================================================================
-- PANEL PROVENTAS — Correcciones de acceso y de edición de ventas
--
-- 1. Miembros activos: un usuario creado en Auth ya no tiene acceso solo
--    por existir. Su perfil nace inactivo y un admin lo activa. Quienes ya
--    tenían perfil al aplicar esta migración conservan su acceso.
-- 2. Cambiar el producto de una venta recalcula precio, costo y fecha de
--    fin desde el catálogo, salvo los valores que se cambien a mano en la
--    misma edición. Cambiar la fecha de inicio recalcula la fecha de fin.
-- =====================================================================

-- 1. Miembros activos ----------------------------------------------------
alter table public.perfiles
  add column activo boolean not null default false;

update public.perfiles set activo = true;

create or replace function privado.es_miembro()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and activo
  );
$$;

create or replace function privado.es_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and activo and rol = 'admin'
  );
$$;

-- 2. Recalcular al editar una venta ---------------------------------------
create or replace function privado.completar_suscripcion()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  p record;
begin
  if tg_op = 'INSERT' then
    select precio_venta, costo, duracion_meses into p
    from public.productos where id = new.producto_id;

    if not found then
      raise exception 'El producto % no existe', new.producto_id;
    end if;

    new.precio_venta := coalesce(new.precio_venta, p.precio_venta);
    new.costo        := coalesce(new.costo, p.costo);
    new.fecha_fin    := coalesce(new.fecha_fin,
                          (new.fecha_inicio + make_interval(months => p.duracion_meses))::date);
  else
    new.actualizado_en := now();

    if new.producto_id is distinct from old.producto_id
       or new.fecha_inicio is distinct from old.fecha_inicio then
      select precio_venta, costo, duracion_meses into p
      from public.productos where id = new.producto_id;

      if not found then
        raise exception 'El producto % no existe', new.producto_id;
      end if;

      if new.producto_id is distinct from old.producto_id then
        if new.precio_venta is not distinct from old.precio_venta then
          new.precio_venta := p.precio_venta;
        end if;
        if new.costo is not distinct from old.costo then
          new.costo := p.costo;
        end if;
      end if;

      if new.fecha_fin is not distinct from old.fecha_fin then
        new.fecha_fin := (new.fecha_inicio + make_interval(months => p.duracion_meses))::date;
      end if;
    end if;

    if new.anulada and not old.anulada then
      new.anulada_en := now();
    end if;
    if old.anulada and not new.anulada then
      raise exception 'Una venta anulada no se puede reactivar; registra una nueva.';
    end if;
  end if;
  return new;
end;
$$;
