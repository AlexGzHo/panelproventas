-- =====================================================================
-- Programa las tareas diarias:
--   * avisos por Telegram: cada 15 minutos entre las 8:00 y las 10:45
--     (hora de Lima). Cada pasada manda lo pendiente y reintenta lo que
--     falló; la base evita que un aviso salga dos veces.
--   * papelera: cada día a las 4:00 borra lo que lleva más de 30 días.
--
-- Antes de ejecutarlo:
--   1. Supabase → Database → Extensions: activa pg_cron y pg_net.
--   2. Cambia abajo TU-PROYECTO por el código de tu proyecto (lo ves en
--      la dirección: https://TU-PROYECTO.supabase.co).
--   3. Cambia LA-MISMA-CLAVE-QUE-AVISOS_SECRETO por la clave que pusiste
--      en el secreto AVISOS_SECRETO de las Edge Functions.
-- Se puede ejecutar otra vez sin problema: reemplaza lo anterior.
-- =====================================================================

-- Guarda la dirección y la clave cifradas en Vault (no quedan a la vista)
delete from vault.secrets where name in ('proventas_url', 'proventas_avisos_secreto');
select vault.create_secret('https://TU-PROYECTO.supabase.co', 'proventas_url');
select vault.create_secret('LA-MISMA-CLAVE-QUE-AVISOS_SECRETO', 'proventas_avisos_secreto');

select cron.unschedule(jobname) from cron.job
 where jobname in ('proventas-avisos', 'proventas-papelera');

-- 13:00 a 15:45 UTC = 8:00 a 10:45 en Lima
select cron.schedule(
  'proventas-avisos',
  '*/15 13-15 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'proventas_url')
           || '/functions/v1/enviar-avisos',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-secreto',
      (select decrypted_secret from vault.decrypted_secrets where name = 'proventas_avisos_secreto')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
  $$
);

-- 09:00 UTC = 4:00 en Lima
select cron.schedule('proventas-papelera', '0 9 * * *', $$ select privado.vaciar_papelera(); $$);

-- Para revisar: select * from cron.job;
-- Últimas ejecuciones: select * from cron.job_run_details order by start_time desc limit 20;
-- Respuestas del bot:  select * from net._http_response order by created desc limit 20;
