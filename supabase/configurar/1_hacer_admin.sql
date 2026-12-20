-- =====================================================================
-- Convierte una cuenta en ADMIN de la plataforma.
--
-- Antes: crea la cuenta en Supabase → Authentication → Users → Add user
-- (por ejemplo admin@tu-correo.com), con una contraseña distinta a la de
-- tu cuenta de vendedora. Luego cambia el correo de abajo y ejecuta todo.
--
-- La cuenta admin no pertenece a ningún negocio: ve negocios, pagos y
-- plataformas comunes, pero no clientes, cuentas ni contraseñas.
-- =====================================================================
do $$
declare
  v_correo  text := 'CAMBIA-ESTE-CORREO@ejemplo.com';
  v_usuario uuid;
  v_negocio bigint;
begin
  select id into v_usuario from auth.users where lower(email) = lower(trim(v_correo));
  if v_usuario is null then
    raise exception 'No existe un usuario con el correo %. Créalo primero en Authentication → Users.', v_correo;
  end if;

  select negocio_id into v_negocio from public.perfiles where id = v_usuario;

  update public.perfiles
     set rol = 'admin', negocio_id = null, activo = true
   where id = v_usuario;

  -- Borra el negocio vacío que se creó solo al registrar la cuenta
  if v_negocio is not null
     and exists (select 1 from public.negocios where id = v_negocio and dueno_id = v_usuario and not exento)
     and not exists (select 1 from public.suscripciones where negocio_id = v_negocio)
     and not exists (select 1 from public.clientes where negocio_id = v_negocio)
     and not exists (select 1 from public.perfiles where negocio_id = v_negocio)
  then
    delete from public.negocios where id = v_negocio;
  end if;

  raise notice 'Listo: % ahora es admin de la plataforma.', v_correo;
end;
$$;
