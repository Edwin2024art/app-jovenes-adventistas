create extension if not exists pg_cron;

select cron.schedule(
  'versiculo-del-dia',
  '0 11 * * *',
  $$select public.enviar_versiculo_del_dia();$$
);
