-- HR managers can see only the profiles of accounts explicitly added to MiniPort staff access.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION public.has_admin_permission(_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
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
        AND (
          _permission = ANY(a.permission_keys)
          OR (_permission = 'hr.view' AND 'hr.manage' = ANY(a.permission_keys))
        )
    )
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_view_staff_profile(_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF NOT public.has_admin_permission('hr.view') THEN RETURN false; END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.admin_staff_access a
    WHERE a.user_id = _profile_id
      AND a.active = true
      AND (a.expires_at IS NULL OR a.expires_at > now())
  );
END;
$$;
REVOKE ALL ON FUNCTION private.can_view_staff_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_view_staff_profile(uuid) TO authenticated;

DROP POLICY IF EXISTS "HR managers read active employee profiles" ON public.profiles;
CREATE POLICY "HR managers read active employee profiles"
ON public.profiles FOR SELECT TO authenticated
USING (private.can_view_staff_profile(id));

CREATE OR REPLACE FUNCTION public.enforce_staff_attendance_clock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
     OR public.has_admin_permission('hr.manage') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.staff_user_id := (SELECT auth.uid());
    NEW.work_date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
    NEW.clock_in := now();
    NEW.clock_out := NULL;
    NEW.status := 'present';
    NEW.note := '';
    RETURN NEW;
  END IF;
  IF NEW.staff_user_id <> OLD.staff_user_id
     OR NEW.work_date <> OLD.work_date
     OR NEW.clock_in <> OLD.clock_in
     OR NEW.note <> OLD.note
     OR NEW.status <> OLD.status
     OR OLD.clock_out IS NOT NULL
     OR NEW.clock_out IS NULL THEN
    RAISE EXCEPTION 'Employees may only clock out their own open attendance record';
  END IF;
  NEW.clock_out := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_clock_in()
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE new_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  INSERT INTO public.staff_attendance(staff_user_id, work_date, clock_in)
  VALUES ((SELECT auth.uid()), (now() AT TIME ZONE 'Asia/Kolkata')::date, now())
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_clock_out()
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.staff_attendance
  SET clock_out = now()
  WHERE staff_user_id = (SELECT auth.uid())
    AND work_date = (now() AT TIME ZONE 'Asia/Kolkata')::date
    AND clock_out IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'No open attendance record for today'; END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_staff_leave_request_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
     OR public.has_admin_permission('hr.manage') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.staff_user_id := (SELECT auth.uid());
    NEW.status := 'pending';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.reviewer_note := '';
    RETURN NEW;
  END IF;
  IF NEW.staff_user_id <> OLD.staff_user_id
     OR NEW.leave_type <> OLD.leave_type
     OR NEW.start_date <> OLD.start_date
     OR NEW.end_date <> OLD.end_date
     OR NEW.reason <> OLD.reason
     OR OLD.status <> 'pending'
     OR NEW.status <> 'cancelled'
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewer_note <> OLD.reviewer_note THEN
    RAISE EXCEPTION 'Employees may only cancel their own pending leave request';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_staff_leave_request_access ON public.staff_leave_requests;
CREATE TRIGGER enforce_staff_leave_request_access
BEFORE INSERT OR UPDATE ON public.staff_leave_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_staff_leave_request_access();

NOTIFY pgrst, 'reload schema';
