-- Employee operations: shifts, attendance, leave and performance notes.
CREATE TABLE IF NOT EXISTS public.staff_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shift_start timestamptz NOT NULL,
  shift_end timestamptz NOT NULL,
  break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 480),
  work_location text NOT NULL DEFAULT 'Faridabad',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled','completed')),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (shift_end > shift_start)
);

CREATE TABLE IF NOT EXISTS public.staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  work_date date NOT NULL DEFAULT current_date,
  clock_in timestamptz NOT NULL DEFAULT now(),
  clock_out timestamptz,
  status text NOT NULL DEFAULT 'present' CHECK (status IN ('present','late','half_day','absent')),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_user_id, work_date),
  CHECK (clock_out IS NULL OR clock_out >= clock_in)
);

CREATE TABLE IF NOT EXISTS public.staff_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  leave_type text NOT NULL CHECK (leave_type IN ('casual','sick','unpaid','other')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  reviewer_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.staff_performance_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  goals_met text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);

CREATE INDEX IF NOT EXISTS staff_shifts_user_start_idx ON public.staff_shifts(staff_user_id, shift_start DESC);
CREATE INDEX IF NOT EXISTS staff_attendance_user_date_idx ON public.staff_attendance(staff_user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS staff_leave_user_date_idx ON public.staff_leave_requests(staff_user_id, start_date DESC);
CREATE INDEX IF NOT EXISTS staff_performance_user_period_idx ON public.staff_performance_reviews(staff_user_id, period_end DESC);

ALTER TABLE public.staff_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_performance_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff and HR read assigned shifts" ON public.staff_shifts
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR manage shifts" ON public.staff_shifts
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE POLICY "Staff and HR read attendance" ON public.staff_attendance
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff clock in attendance" ON public.staff_attendance
FOR INSERT TO authenticated
WITH CHECK (staff_user_id = (SELECT auth.uid()) AND work_date = current_date);
CREATE POLICY "Staff clock out own attendance" ON public.staff_attendance
FOR UPDATE TO authenticated
USING (staff_user_id = (SELECT auth.uid()) AND clock_out IS NULL)
WITH CHECK (staff_user_id = (SELECT auth.uid()));
CREATE POLICY "HR manage attendance" ON public.staff_attendance
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE POLICY "Staff and HR read leave requests" ON public.staff_leave_requests
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "Staff submit own leave requests" ON public.staff_leave_requests
FOR INSERT TO authenticated
WITH CHECK (staff_user_id = (SELECT auth.uid()) AND status = 'pending');
CREATE POLICY "Staff cancel pending leave requests" ON public.staff_leave_requests
FOR UPDATE TO authenticated
USING (staff_user_id = (SELECT auth.uid()) AND status = 'pending')
WITH CHECK (staff_user_id = (SELECT auth.uid()) AND status = 'cancelled');
CREATE POLICY "HR manage leave requests" ON public.staff_leave_requests
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

CREATE POLICY "Staff and HR read performance reviews" ON public.staff_performance_reviews
FOR SELECT TO authenticated
USING (staff_user_id = (SELECT auth.uid()) OR public.has_admin_permission('hr.view'));
CREATE POLICY "HR manage performance reviews" ON public.staff_performance_reviews
FOR ALL TO authenticated
USING (public.has_admin_permission('hr.manage'))
WITH CHECK (public.has_admin_permission('hr.manage'));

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
    NEW.work_date := current_date;
    NEW.clock_in := now();
    NEW.clock_out := NULL;
    NEW.status := 'present';
    RETURN NEW;
  END IF;
  IF NEW.staff_user_id <> OLD.staff_user_id
     OR NEW.work_date <> OLD.work_date
     OR NEW.clock_in <> OLD.clock_in
     OR NEW.note <> OLD.note
     OR OLD.clock_out IS NOT NULL
     OR NEW.clock_out IS NULL THEN
    RAISE EXCEPTION 'Employees may only clock out their own open attendance record';
  END IF;
  NEW.clock_out := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_staff_attendance_clock ON public.staff_attendance;
CREATE TRIGGER enforce_staff_attendance_clock
BEFORE INSERT OR UPDATE ON public.staff_attendance
FOR EACH ROW EXECUTE FUNCTION public.enforce_staff_attendance_clock();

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
  VALUES ((SELECT auth.uid()), current_date, now())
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
    AND work_date = current_date
    AND clock_out IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'No open attendance record for today'; END IF;
  RETURN true;
END;
$$;

GRANT SELECT, INSERT, UPDATE ON public.staff_attendance TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.staff_leave_requests TO authenticated;
GRANT SELECT ON public.staff_shifts, public.staff_performance_reviews TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.staff_shifts, public.staff_performance_reviews TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_clock_in() TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_clock_out() TO authenticated;
REVOKE ALL ON FUNCTION public.staff_clock_in() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.staff_clock_out() FROM PUBLIC, anon;
NOTIFY pgrst, 'reload schema';
