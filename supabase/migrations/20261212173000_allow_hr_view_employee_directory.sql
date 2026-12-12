-- HR users may view employee directory entries only; no customer/driver profile access.
DROP POLICY IF EXISTS "HR view employee directory" ON public.admin_staff_directory;
CREATE POLICY "HR view employee directory"
ON public.admin_staff_directory
FOR SELECT TO authenticated
USING (public.has_admin_permission('hr.view'));

NOTIFY pgrst, 'reload schema';
