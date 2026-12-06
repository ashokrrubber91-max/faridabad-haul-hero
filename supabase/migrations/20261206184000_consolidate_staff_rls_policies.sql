-- Consolidate permissive policies while preserving staff self-service and HR controls.
DROP POLICY IF EXISTS "HR managers read active employee profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to read own profile" ON public.profiles;
CREATE POLICY "Users and HR read permitted profiles"
ON public.profiles FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = id OR private.can_view_staff_profile(id));

DROP POLICY IF EXISTS "HR manage shifts" ON public.staff_shifts;
DROP POLICY IF EXISTS "Staff and HR read assigned shifts" ON public.staff_shifts;
CREATE POLICY "Staff and HR read assigned shifts"
ON public.staff_shifts FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR insert shifts"
ON public.staff_shifts FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR update shifts"
ON public.staff_shifts FOR UPDATE TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR delete shifts"
ON public.staff_shifts FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));

DROP POLICY IF EXISTS "HR manage attendance" ON public.staff_attendance;
DROP POLICY IF EXISTS "Staff and HR read attendance" ON public.staff_attendance;
DROP POLICY IF EXISTS "Staff clock in attendance" ON public.staff_attendance;
DROP POLICY IF EXISTS "Staff clock out own attendance" ON public.staff_attendance;
CREATE POLICY "Staff and HR read attendance"
ON public.staff_attendance FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff or HR insert attendance"
ON public.staff_attendance FOR INSERT TO authenticated
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND work_date = (now() AT TIME ZONE 'Asia/Kolkata')::date)
);
CREATE POLICY "Staff clock out or HR update attendance"
ON public.staff_attendance FOR UPDATE TO authenticated
USING (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND clock_out IS NULL)
)
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR staff_user_id = (SELECT auth.uid())
);
CREATE POLICY "HR delete attendance"
ON public.staff_attendance FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));

DROP POLICY IF EXISTS "HR manage leave requests" ON public.staff_leave_requests;
DROP POLICY IF EXISTS "Staff and HR read leave requests" ON public.staff_leave_requests;
DROP POLICY IF EXISTS "Staff submit own leave requests" ON public.staff_leave_requests;
DROP POLICY IF EXISTS "Staff cancel pending leave requests" ON public.staff_leave_requests;
CREATE POLICY "Staff and HR read leave requests"
ON public.staff_leave_requests FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff or HR insert leave requests"
ON public.staff_leave_requests FOR INSERT TO authenticated
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND status = 'pending')
);
CREATE POLICY "Staff cancel or HR update leave requests"
ON public.staff_leave_requests FOR UPDATE TO authenticated
USING (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND status = 'pending')
)
WITH CHECK (
  public.has_admin_permission('hr.manage')
  OR (staff_user_id = (SELECT auth.uid()) AND status = 'cancelled')
);
CREATE POLICY "HR delete leave requests"
ON public.staff_leave_requests FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));

DROP POLICY IF EXISTS "HR manage performance reviews" ON public.staff_performance_reviews;
DROP POLICY IF EXISTS "Staff and HR read performance reviews" ON public.staff_performance_reviews;
CREATE POLICY "Staff and HR read performance reviews"
ON public.staff_performance_reviews FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR insert performance reviews"
ON public.staff_performance_reviews FOR INSERT TO authenticated
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR update performance reviews"
ON public.staff_performance_reviews FOR UPDATE TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));
CREATE POLICY "HR delete performance reviews"
ON public.staff_performance_reviews FOR DELETE TO authenticated
USING (public.has_admin_permission('hr.manage'));
NOTIFY pgrst, 'reload schema';
