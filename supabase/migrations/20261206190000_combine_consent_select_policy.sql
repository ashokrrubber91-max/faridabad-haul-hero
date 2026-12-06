DROP POLICY IF EXISTS user_consents_admin_select ON public.user_consents;
DROP POLICY IF EXISTS user_consents_own_select ON public.user_consents;
CREATE POLICY user_consents_select_own_or_admin ON public.user_consents
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );
NOTIFY pgrst, 'reload schema';
