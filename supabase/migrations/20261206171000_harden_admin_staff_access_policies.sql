-- Consolidate staff table SELECT access and keep trigger/helper functions
-- from being callable as standalone RPC endpoints.
DROP POLICY IF EXISTS "Admins manage staff access" ON public.admin_staff_access;
DROP POLICY IF EXISTS "Staff can read own access" ON public.admin_staff_access;

CREATE POLICY "Admins manage staff access rows"
ON public.admin_staff_access FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
);

CREATE POLICY "Admins insert staff access rows"
ON public.admin_staff_access FOR INSERT TO authenticated
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins update staff access rows"
ON public.admin_staff_access FOR UPDATE TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins delete staff access rows"
ON public.admin_staff_access FOR DELETE TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.admin_staff_access a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.active = true
        AND (a.expires_at IS NULL OR a.expires_at > now())
        AND _permission = ANY(a.permission_keys)
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.audit_admin_staff_access_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated;
NOTIFY pgrst, 'reload schema';
