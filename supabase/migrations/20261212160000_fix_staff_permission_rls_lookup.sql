-- Make employee permission checks work with admin-only RLS on the access table.
-- The helper can inspect only the caller's own grant; it accepts no target user ID.
CREATE OR REPLACE FUNCTION private.has_admin_permission_for_current_user(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL THEN false
    WHEN public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN true
    ELSE EXISTS (
      SELECT 1
      FROM public.admin_staff_access AS a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.active IS TRUE
        AND (a.expires_at IS NULL OR a.expires_at > now())
        AND (
          _permission = ANY(a.permission_keys)
          OR (_permission = 'hr.view' AND 'hr.manage' = ANY(a.permission_keys))
        )
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.has_admin_permission_for_current_user(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_admin_permission_for_current_user(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
  SELECT private.has_admin_permission_for_current_user(_permission);
$function$;

REVOKE ALL ON FUNCTION public.has_admin_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
