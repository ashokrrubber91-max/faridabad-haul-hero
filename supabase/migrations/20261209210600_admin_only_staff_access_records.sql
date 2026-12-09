-- Admin workspace access records are privileged admin data.
-- Staff may use explicitly delegated operational modules, but cannot read
-- the underlying owner-controlled access-control table.
DROP POLICY IF EXISTS "Admins manage staff access rows" ON public.admin_staff_access;
CREATE POLICY "Only admins read staff access rows"
ON public.admin_staff_access
FOR SELECT
TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

NOTIFY pgrst, 'reload schema';
