-- =====================================================================
-- PANEL PROVENTAS — Plataformas comunes de ejemplo
-- Son las plataformas COMUNES que ven todos los vendedores. Los productos,
-- precios y costos los crea cada vendedor en su Catálogo.
-- =====================================================================

insert into public.plataformas (nombre, color, campos_acceso) values
  ('Netflix',         '#E50914', array['correo', 'contrasena', 'perfil', 'pin']),
  ('ChatGPT',         '#10A37F', array['correo', 'contrasena']),
  ('Spotify',         '#1DB954', array['correo', 'contrasena']),
  ('Disney+',         '#113CCF', array['correo', 'contrasena', 'perfil', 'pin']),
  ('Max',             '#002BE7', array['correo', 'contrasena', 'perfil', 'pin']),
  ('Prime Video',     '#00A8E1', array['correo', 'contrasena', 'perfil', 'pin']),
  ('YouTube Premium', '#FF0000', array['correo', 'contrasena']),
  ('Canva',           '#00C4CC', array['correo', 'contrasena'])
on conflict do nothing;

-- Para convertir una cuenta en admin de la plataforma usa
-- supabase/configurar/1_hacer_admin.sql
