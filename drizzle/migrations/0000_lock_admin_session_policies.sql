DROP POLICY IF EXISTS "Anyone can create sessions" ON public.admin_session;

DROP POLICY IF EXISTS "Authenticated access to read sessions" ON public.admin_session;

CREATE POLICY "Authenticated access to read sessions"
  ON public.admin_session FOR SELECT
  USING ((select public.has_valid_session()));

REVOKE INSERT, UPDATE ON public.admin_session FROM anon, authenticated;