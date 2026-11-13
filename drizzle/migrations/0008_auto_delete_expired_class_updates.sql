CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE OR REPLACE FUNCTION public.purge_expired_class_updates() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.class_updates WHERE expires_at IS NOT NULL AND expires_at <= now();
$$;
REVOKE ALL ON FUNCTION public.purge_expired_class_updates() FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('purge-expired-class-updates', '0 * * * *', 'SELECT public.purge_expired_class_updates()');