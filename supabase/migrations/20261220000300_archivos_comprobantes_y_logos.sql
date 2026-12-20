-- =====================================================================
-- PANEL PROVENTAS — Archivos: comprobantes de pago (privado) y logos (público)
--
-- Va aparte para que, si Supabase no deja crear algo en Storage desde el
-- editor SQL, el resto de la fase 1 ya quede aplicado. En ese caso los
-- buckets y reglas se pueden crear desde Storage en el panel de Supabase.
-- =====================================================================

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
              and (storage.foldername(name))[1] = (select privado.mi_negocio())::text
              and (select privado.es_vendedor_del_negocio()));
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
