-- =====================================================================
-- PANEL PROVENTAS — Cuentas de proveedores y credenciales por plataforma
--
-- Decisiones (aprobadas por la dueña del panel el 2026-12-19):
--   * Cada plataforma define qué datos de acceso usan sus cuentas
--     (correo, usuario, contraseña, perfil, PIN, enlace). La interfaz
--     muestra y copia solo esos datos, y solo los que estén llenos.
--   * Una "cuenta" es la que entrega un proveedor; puede tener perfiles
--     vendidos a clientes distintos. Cada venta puede enlazar su cuenta
--     y su perfil.
--   * Contraseñas y PIN se guardan cifrados en Supabase Vault. Las tablas
--     solo guardan el id del secreto. Para leerlos o cambiarlos hay que
--     pasar por funciones que verifican que quien llama es miembro, y
--     cada lectura queda registrada.
-- =====================================================================

create extension if not exists supabase_vault with schema vault;

-- ---------------------------------------------------------------------
-- 1. Proveedores
-- ---------------------------------------------------------------------
create table public.proveedores (
  id              bigint generated always as identity primary key,
  nombre          text not null check (length(trim(nombre)) > 0),
  whatsapp        text,
  notas           text,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

-- Un mismo proveedor no se repite aunque cambien mayúsculas o espacios
create unique index proveedores_nombre_unico on public.proveedores (lower(trim(nombre)));

create trigger proveedores_actualizado
  before update on public.proveedores
  for each row execute function privado.marcar_actualizado();

-- ---------------------------------------------------------------------
-- 2. Datos de acceso que usa cada plataforma
-- ---------------------------------------------------------------------
alter table public.plataformas
  add column campos_acceso text[] not null default array['correo', 'contrasena']::text[]
  constraint campos_acceso_validos check (
    campos_acceso <@ array['correo', 'usuario', 'contrasena', 'perfil', 'pin', 'enlace']::text[]
  );

-- ---------------------------------------------------------------------
-- 3. Cuentas y sus perfiles
-- ---------------------------------------------------------------------
create table public.cuentas (
  id                  bigint generated always as identity primary key,
  plataforma_id       bigint not null references public.plataformas (id) on delete restrict,
  proveedor_id        bigint references public.proveedores (id) on delete set null,
  correo              text,
  usuario             text,
  enlace              text,
  contrasena_secreto  uuid,          -- id en vault.secrets; nunca el valor
  costo               numeric(10,2) not null default 0 check (costo >= 0),
  fecha_vencimiento   date,          -- vencimiento con el proveedor
  notas               text,
  activo              boolean not null default true,
  creado_por          uuid default auth.uid() references auth.users (id) on delete set null,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now()
);

create index cuentas_plataforma_idx  on public.cuentas (plataforma_id);
create index cuentas_proveedor_idx   on public.cuentas (proveedor_id);
create index cuentas_vencimiento_idx on public.cuentas (fecha_vencimiento) where activo;

create trigger cuentas_actualizado
  before update on public.cuentas
  for each row execute function privado.marcar_actualizado();

create table public.cuenta_perfiles (
  id           bigint generated always as identity primary key,
  cuenta_id    bigint not null references public.cuentas (id) on delete cascade,
  nombre       text not null check (length(trim(nombre)) > 0),
  pin_secreto  uuid,                 -- id en vault.secrets; nunca el valor
  creado_en    timestamptz not null default now(),
  unique (cuenta_id, nombre),
  unique (id, cuenta_id)            -- permite exigir que el perfil sea de la cuenta de la venta
);

create index cuenta_perfiles_cuenta_idx on public.cuenta_perfiles (cuenta_id);

-- Cada venta puede indicar qué cuenta y perfil se entregó
alter table public.suscripciones
  add column cuenta_id        bigint references public.cuentas (id) on delete restrict,
  add column cuenta_perfil_id bigint,
  add constraint suscripciones_perfil_de_la_cuenta
    foreign key (cuenta_perfil_id, cuenta_id)
    references public.cuenta_perfiles (id, cuenta_id) on delete restrict,
  add constraint suscripciones_perfil_requiere_cuenta
    check (cuenta_perfil_id is null or cuenta_id is not null);

create index suscripciones_cuenta_idx on public.suscripciones (cuenta_id) where cuenta_id is not null;

-- Registro de quién vio o copió credenciales
create table public.credenciales_lecturas (
  id          bigint generated always as identity primary key,
  cuenta_id   bigint not null references public.cuentas (id) on delete cascade,
  perfil_id   bigint references public.cuenta_perfiles (id) on delete set null,
  leido_por   uuid default auth.uid() references auth.users (id) on delete set null,
  leido_en    timestamptz not null default now()
);

create index credenciales_lecturas_cuenta_idx on public.credenciales_lecturas (cuenta_id, leido_en desc);

-- ---------------------------------------------------------------------
-- 4. Funciones de secretos (Vault)
-- ---------------------------------------------------------------------

-- Crea, cambia o borra un secreto y devuelve el id que corresponde guardar
create or replace function privado.fijar_secreto(p_actual uuid, p_valor text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_valor is null or length(trim(p_valor)) = 0 then
    if p_actual is not null then
      delete from vault.secrets where id = p_actual;
    end if;
    return null;
  end if;

  if p_actual is null then
    return vault.create_secret(p_valor);
  end if;

  perform vault.update_secret(p_actual, p_valor);
  return p_actual;
end;
$$;

revoke all on function privado.fijar_secreto(uuid, text) from public, anon, authenticated;

-- Al borrar una cuenta o un perfil, se borra también su secreto
create or replace function privado.borrar_contrasena_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.contrasena_secreto is not null then
    delete from vault.secrets where id = old.contrasena_secreto;
  end if;
  return old;
end;
$$;

create or replace function privado.borrar_pin_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.pin_secreto is not null then
    delete from vault.secrets where id = old.pin_secreto;
  end if;
  return old;
end;
$$;

create trigger cuentas_borrar_secreto
  after delete on public.cuentas
  for each row execute function privado.borrar_contrasena_cuenta();

create trigger cuenta_perfiles_borrar_secreto
  after delete on public.cuenta_perfiles
  for each row execute function privado.borrar_pin_perfil();

-- Crea una cuenta completa (datos, contraseña y perfiles) en una sola transacción.
-- p: { plataforma_id, proveedor_id?, proveedor_nombre?, correo?, usuario?, enlace?,
--      contrasena?, costo?, fecha_vencimiento?, notas?, perfiles?: [{ nombre, pin? }] }
create or replace function public.crear_cuenta(p jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cuenta_id    bigint;
  v_proveedor_id bigint := nullif(p ->> 'proveedor_id', '')::bigint;
  v_nombre_prov  text   := nullif(trim(p ->> 'proveedor_nombre'), '');
  v_perfil       jsonb;
  v_perfil_id    bigint;
begin
  if not (select privado.es_miembro()) then
    raise exception 'No tienes permiso para registrar cuentas' using errcode = '42501';
  end if;

  if v_proveedor_id is null and v_nombre_prov is not null then
    select id into v_proveedor_id
      from public.proveedores
     where lower(trim(nombre)) = lower(v_nombre_prov);

    if v_proveedor_id is null then
      insert into public.proveedores (nombre) values (v_nombre_prov)
      returning id into v_proveedor_id;
    end if;
  end if;

  insert into public.cuentas (
    plataforma_id, proveedor_id, correo, usuario, enlace,
    costo, fecha_vencimiento, notas, creado_por
  ) values (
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

-- Cambia (o borra, si p_valor viene vacío) la contraseña de una cuenta
create or replace function public.cambiar_contrasena_cuenta(p_cuenta_id bigint, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select privado.es_miembro()) then
    raise exception 'No tienes permiso para cambiar credenciales' using errcode = '42501';
  end if;

  update public.cuentas
     set contrasena_secreto = privado.fijar_secreto(contrasena_secreto, p_valor)
   where id = p_cuenta_id;

  if not found then
    raise exception 'La cuenta % no existe', p_cuenta_id;
  end if;
end;
$$;

-- Cambia (o borra) el PIN de un perfil
create or replace function public.cambiar_pin_perfil(p_perfil_id bigint, p_valor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select privado.es_miembro()) then
    raise exception 'No tienes permiso para cambiar credenciales' using errcode = '42501';
  end if;

  update public.cuenta_perfiles
     set pin_secreto = privado.fijar_secreto(pin_secreto, p_valor)
   where id = p_perfil_id;

  if not found then
    raise exception 'El perfil % no existe', p_perfil_id;
  end if;
end;
$$;

-- Devuelve contraseña y PIN descifrados y deja registro de la lectura
create or replace function public.ver_credenciales(p_cuenta_id bigint, p_perfil_id bigint default null)
returns table (contrasena text, pin text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select privado.es_miembro()) then
    raise exception 'No tienes permiso para ver credenciales' using errcode = '42501';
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

revoke all on function public.crear_cuenta(jsonb) from public, anon;
revoke all on function public.cambiar_contrasena_cuenta(bigint, text) from public, anon;
revoke all on function public.cambiar_pin_perfil(bigint, text) from public, anon;
revoke all on function public.ver_credenciales(bigint, bigint) from public, anon;
grant execute on function public.crear_cuenta(jsonb) to authenticated;
grant execute on function public.cambiar_contrasena_cuenta(bigint, text) to authenticated;
grant execute on function public.cambiar_pin_perfil(bigint, text) to authenticated;
grant execute on function public.ver_credenciales(bigint, bigint) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Seguridad: RLS y permisos por columna
--    Los ids de secretos solo los escriben las funciones de arriba.
-- ---------------------------------------------------------------------
alter table public.proveedores           enable row level security;
alter table public.cuentas               enable row level security;
alter table public.cuenta_perfiles       enable row level security;
alter table public.credenciales_lecturas enable row level security;

revoke all on public.proveedores, public.cuentas, public.cuenta_perfiles,
              public.credenciales_lecturas from anon;

revoke insert, update on public.cuentas, public.cuenta_perfiles from authenticated;
grant select, delete on public.cuentas, public.cuenta_perfiles to authenticated;
grant insert (plataforma_id, proveedor_id, correo, usuario, enlace, costo,
              fecha_vencimiento, notas, activo)
  on public.cuentas to authenticated;
grant update (plataforma_id, proveedor_id, correo, usuario, enlace, costo,
              fecha_vencimiento, notas, activo)
  on public.cuentas to authenticated;
grant insert (cuenta_id, nombre), update (nombre) on public.cuenta_perfiles to authenticated;

revoke insert, update, delete on public.credenciales_lecturas from authenticated;
grant select on public.credenciales_lecturas to authenticated;

create policy "miembros leen proveedores"   on public.proveedores for select to authenticated using ((select privado.es_miembro()));
create policy "miembros crean proveedores"  on public.proveedores for insert to authenticated with check ((select privado.es_miembro()));
create policy "miembros editan proveedores" on public.proveedores for update to authenticated using ((select privado.es_miembro())) with check ((select privado.es_miembro()));
create policy "admin borra proveedores"     on public.proveedores for delete to authenticated using ((select privado.es_admin()));

create policy "miembros leen cuentas"   on public.cuentas for select to authenticated using ((select privado.es_miembro()));
create policy "miembros crean cuentas"  on public.cuentas for insert to authenticated with check ((select privado.es_miembro()));
create policy "miembros editan cuentas" on public.cuentas for update to authenticated using ((select privado.es_miembro())) with check ((select privado.es_miembro()));
create policy "admin borra cuentas"     on public.cuentas for delete to authenticated using ((select privado.es_admin()));

create policy "miembros leen perfiles de cuenta"   on public.cuenta_perfiles for select to authenticated using ((select privado.es_miembro()));
create policy "miembros crean perfiles de cuenta"  on public.cuenta_perfiles for insert to authenticated with check ((select privado.es_miembro()));
create policy "miembros editan perfiles de cuenta" on public.cuenta_perfiles for update to authenticated using ((select privado.es_miembro())) with check ((select privado.es_miembro()));
create policy "miembros borran perfiles de cuenta" on public.cuenta_perfiles for delete to authenticated using ((select privado.es_miembro()));

create policy "admin lee registro de credenciales" on public.credenciales_lecturas for select to authenticated using ((select privado.es_admin()));

-- ---------------------------------------------------------------------
-- 6. Datos de acceso de las plataformas ya creadas
--    (en una base nueva, supabase/seed.sql los trae ya puestos)
-- ---------------------------------------------------------------------
update public.plataformas set campos_acceso = array['correo', 'contrasena', 'perfil', 'pin']
 where nombre in ('Netflix', 'Disney+', 'Max', 'Prime Video');
update public.plataformas set campos_acceso = array['correo', 'contrasena']
 where nombre in ('ChatGPT', 'Spotify', 'YouTube Premium', 'Canva');
