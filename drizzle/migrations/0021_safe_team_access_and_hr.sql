-- Approved scope: employee access and HR only. No customer, payment or legal permissions.
CREATE TABLE public.admin_workspace_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK (id), max_active_staff integer NOT NULL DEFAULT 10 CHECK (max_active_staff BETWEEN 1 AND 500),
 updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid REFERENCES public.profiles(id)
);
CREATE TABLE public.admin_staff_access (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id),
 permission_keys text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT false, expires_at timestamptz,
 notes text NOT NULL DEFAULT '' CHECK (char_length(notes)<=1000), created_by uuid NOT NULL REFERENCES public.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (cardinality(permission_keys) BETWEEN 1 AND 4),
 CHECK (permission_keys <@ ARRAY['staff.self','hr.view','hr.manage','audit.view']::text[])
);
CREATE TABLE public.admin_staff_access_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id uuid REFERENCES public.profiles(id),
 staff_user_id uuid REFERENCES public.profiles(id), action text NOT NULL, details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.admin_staff_directory (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id), full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
 work_email text NOT NULL CHECK (work_email=lower(btrim(work_email))), job_title text NOT NULL DEFAULT 'Employee', department text NOT NULL DEFAULT 'Team',
 role_key text NOT NULL DEFAULT 'custom' CHECK (role_key IN ('operations','support','finance','compliance','marketing','hr','viewer','custom')),
 invitation_status text NOT NULL DEFAULT 'active' CHECK (invitation_status IN ('invited','accepted','active','revoked')),
 invited_by uuid NOT NULL REFERENCES public.profiles(id), invited_at timestamptz NOT NULL DEFAULT now(), accepted_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.staff_shifts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), staff_user_id uuid NOT NULL REFERENCES public.profiles(id),
 shift_start timestamptz NOT NULL, shift_end timestamptz NOT NULL CHECK (shift_end>shift_start),
 break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 480), work_location text NOT NULL DEFAULT 'Faridabad' CHECK (char_length(work_location)<=200),
 notes text NOT NULL DEFAULT '' CHECK (char_length(notes)<=2000), status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','cancelled','completed')),
 created_by uuid NOT NULL REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.staff_attendance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), staff_user_id uuid NOT NULL REFERENCES public.profiles(id),
 work_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date), clock_in timestamptz NOT NULL DEFAULT now(), clock_out timestamptz CHECK(clock_out>=clock_in),
 status text NOT NULL DEFAULT 'present' CHECK(status IN ('present','late','half_day','absent')), note text NOT NULL DEFAULT '' CHECK (char_length(note)<=2000),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(staff_user_id,work_date)
);
CREATE TABLE public.staff_leave_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), staff_user_id uuid NOT NULL REFERENCES public.profiles(id),
 leave_type text NOT NULL CHECK(leave_type IN ('casual','sick','unpaid','other')), start_date date NOT NULL, end_date date NOT NULL CHECK(end_date>=start_date),
 reason text NOT NULL CHECK(char_length(btrim(reason)) BETWEEN 3 AND 1000), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled')),
 reviewed_by uuid REFERENCES public.profiles(id), reviewed_at timestamptz, reviewer_note text NOT NULL DEFAULT '' CHECK(char_length(reviewer_note)<=1000), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.staff_performance_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), staff_user_id uuid NOT NULL REFERENCES public.profiles(id), period_start date NOT NULL, period_end date NOT NULL CHECK(period_end>=period_start),
 rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5), goals_met text NOT NULL DEFAULT '' CHECK(char_length(goals_met)<=2000), notes text NOT NULL DEFAULT '' CHECK(char_length(notes)<=2000),
 created_by uuid NOT NULL REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.admin_workspace_settings (id,max_active_staff) VALUES(true,10);

GRANT ALL ON public.admin_workspace_settings,public.admin_staff_access,public.admin_staff_directory,public.admin_staff_access_audit,public.staff_shifts,public.staff_attendance,public.staff_leave_requests,public.staff_performance_reviews TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.admin_staff_access_audit_id_seq TO service_role;
REVOKE ALL ON public.admin_workspace_settings,public.admin_staff_access,public.admin_staff_directory,public.admin_staff_access_audit,public.staff_shifts,public.staff_attendance,public.staff_leave_requests,public.staff_performance_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.admin_workspace_settings,public.admin_staff_access,public.admin_staff_directory,public.admin_staff_access_audit,public.staff_shifts,public.staff_attendance,public.staff_leave_requests,public.staff_performance_reviews TO authenticated;
GRANT INSERT,UPDATE,DELETE ON public.staff_shifts,public.staff_performance_reviews TO authenticated;
GRANT INSERT,UPDATE ON public.staff_leave_requests TO authenticated;

ALTER TABLE public.admin_workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_staff_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_staff_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_staff_access_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_performance_reviews ENABLE ROW LEVEL SECURITY;

CREATE INDEX ON public.admin_workspace_settings(updated_by);
CREATE INDEX ON public.admin_staff_access(created_by);
CREATE INDEX ON public.admin_staff_access_audit(actor_id,created_at DESC);
CREATE INDEX ON public.admin_staff_access_audit(staff_user_id,created_at DESC);
CREATE INDEX ON public.admin_staff_directory(invited_by);
CREATE UNIQUE INDEX ON public.admin_staff_directory(work_email) WHERE work_email<>'';
CREATE INDEX ON public.staff_shifts(staff_user_id,shift_start DESC);
CREATE INDEX ON public.staff_shifts(created_by);
CREATE INDEX ON public.staff_attendance(staff_user_id,work_date DESC);
CREATE INDEX ON public.staff_leave_requests(staff_user_id,start_date DESC);
CREATE INDEX ON public.staff_leave_requests(reviewed_by);
CREATE INDEX ON public.staff_performance_reviews(staff_user_id,period_end DESC);
CREATE INDEX ON public.staff_performance_reviews(created_by);

CREATE FUNCTION public.is_active_staff(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.admin_staff_access WHERE user_id=_user_id AND active AND (expires_at IS NULL OR expires_at>now()));
$$;
CREATE FUNCTION public.has_admin_permission(_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND (
 public.has_role((SELECT auth.uid()),'admin'::public.app_role) OR EXISTS(
 SELECT 1 FROM public.admin_staff_access WHERE user_id=(SELECT auth.uid()) AND active AND (expires_at IS NULL OR expires_at>now()) AND _permission=ANY(permission_keys)));
$$;
REVOKE ALL ON FUNCTION public.is_active_staff(uuid),public.has_admin_permission(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_active_staff(uuid),public.has_admin_permission(text) TO authenticated,service_role;

CREATE POLICY "Admins read seat limit" ON public.admin_workspace_settings FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Owner or admins read staff access" ON public.admin_staff_access FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Staff and HR read directory" ON public.admin_staff_directory FOR SELECT TO authenticated USING((user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid())))) OR (SELECT public.has_admin_permission('hr.view')) OR (SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "Admins read access audit" ON public.admin_staff_access_audit FOR SELECT TO authenticated USING((SELECT public.has_role((SELECT auth.uid()),'admin')) OR (SELECT public.has_admin_permission('audit.view')));
CREATE POLICY "Staff or HR read shifts" ON public.staff_shifts FOR SELECT TO authenticated USING((staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid())))) OR (SELECT public.has_admin_permission('hr.view')) OR (SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "HR inserts shifts" ON public.staff_shifts FOR INSERT TO authenticated WITH CHECK((SELECT public.has_admin_permission('hr.manage')) AND created_by=(SELECT auth.uid()) AND public.is_active_staff(staff_user_id));
CREATE POLICY "HR updates shifts" ON public.staff_shifts FOR UPDATE TO authenticated USING((SELECT public.has_admin_permission('hr.manage'))) WITH CHECK((SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "HR deletes shifts" ON public.staff_shifts FOR DELETE TO authenticated USING((SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "Staff or HR read attendance" ON public.staff_attendance FOR SELECT TO authenticated USING((staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid())))) OR (SELECT public.has_admin_permission('hr.view')) OR (SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "Staff or HR read leave" ON public.staff_leave_requests FOR SELECT TO authenticated USING((staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid())))) OR (SELECT public.has_admin_permission('hr.view')) OR (SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "Active staff submits leave" ON public.staff_leave_requests FOR INSERT TO authenticated WITH CHECK(staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid()))) AND status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND reviewer_note='');
CREATE POLICY "Staff cancels or HR reviews leave" ON public.staff_leave_requests FOR UPDATE TO authenticated USING((staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid()))) AND status='pending') OR (SELECT public.has_admin_permission('hr.manage'))) WITH CHECK((staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid()))) AND status='cancelled') OR (SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "Staff or HR read reviews" ON public.staff_performance_reviews FOR SELECT TO authenticated USING((staff_user_id=(SELECT auth.uid()) AND (SELECT public.is_active_staff((SELECT auth.uid())))) OR (SELECT public.has_admin_permission('hr.view')) OR (SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "HR inserts reviews" ON public.staff_performance_reviews FOR INSERT TO authenticated WITH CHECK((SELECT public.has_admin_permission('hr.manage')) AND created_by=(SELECT auth.uid()) AND public.is_active_staff(staff_user_id));
CREATE POLICY "HR updates reviews" ON public.staff_performance_reviews FOR UPDATE TO authenticated USING((SELECT public.has_admin_permission('hr.manage'))) WITH CHECK((SELECT public.has_admin_permission('hr.manage')));
CREATE POLICY "HR deletes reviews" ON public.staff_performance_reviews FOR DELETE TO authenticated USING((SELECT public.has_admin_permission('hr.manage')));

CREATE FUNCTION public.guard_staff_leave_update() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.staff_user_id IS DISTINCT FROM OLD.staff_user_id OR NEW.leave_type IS DISTINCT FROM OLD.leave_type OR NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date OR NEW.reason IS DISTINCT FROM OLD.reason OR NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Leave details cannot be rewritten'; END IF;
 IF OLD.status<>'pending' THEN RAISE EXCEPTION 'This leave request has already been decided'; END IF;
 IF public.has_admin_permission('hr.manage') AND NEW.status IN ('approved','rejected') THEN
  NEW.reviewed_by:=auth.uid(); NEW.reviewed_at:=now(); RETURN NEW;
 END IF;
 IF OLD.staff_user_id=auth.uid() AND public.is_active_staff(auth.uid()) AND NEW.status='cancelled' AND NEW.reviewed_by IS NOT DISTINCT FROM OLD.reviewed_by AND NEW.reviewed_at IS NOT DISTINCT FROM OLD.reviewed_at AND NEW.reviewer_note IS NOT DISTINCT FROM OLD.reviewer_note THEN RETURN NEW; END IF;
 RAISE EXCEPTION 'Only HR may approve or reject leave';
END; $$;
CREATE TRIGGER guard_staff_leave_update BEFORE UPDATE ON public.staff_leave_requests FOR EACH ROW EXECUTE FUNCTION public.guard_staff_leave_update();
REVOKE ALL ON FUNCTION public.guard_staff_leave_update() FROM PUBLIC,anon,authenticated;

-- Only guarded routines can change access or settings. All seat mutations use the same lock.
CREATE FUNCTION public.grant_admin_staff_access(p_user_id uuid,p_permission_keys text[],p_active boolean DEFAULT true,p_expires_at timestamptz DEFAULT NULL,p_notes text DEFAULT '') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE actor uuid:=auth.uid(); target_id uuid; seat_limit integer; active_seats integer; person public.profiles%ROWTYPE;
BEGIN
 IF actor IS NULL OR NOT public.has_role(actor,'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF p_user_id IS NULL OR p_user_id=actor OR public.has_role(p_user_id,'admin') THEN RAISE EXCEPTION 'Choose a non-admin employee'; END IF;
 IF p_permission_keys IS NULL OR cardinality(p_permission_keys) NOT BETWEEN 1 AND 4 OR NOT(p_permission_keys <@ ARRAY['staff.self','hr.view','hr.manage','audit.view']::text[]) OR array_position(p_permission_keys,NULL) IS NOT NULL OR cardinality(p_permission_keys)<>(SELECT count(DISTINCT k) FROM unnest(p_permission_keys) k) THEN RAISE EXCEPTION 'Only reviewed Team Access and HR permissions are available'; END IF;
 IF p_active IS NULL OR char_length(coalesce(p_notes,''))>1000 OR (p_active AND p_expires_at IS NOT NULL AND p_expires_at<=now()) THEN RAISE EXCEPTION 'Invalid staff access details'; END IF;
 SELECT * INTO person FROM public.profiles WHERE id=p_user_id;
 IF NOT FOUND OR char_length(btrim(person.name)) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'A registered employee with a valid name is required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('miniport_admin_staff_seat_limit'));
 SELECT max_active_staff INTO STRICT seat_limit FROM public.admin_workspace_settings WHERE id=true FOR UPDATE;
 IF p_active THEN
 SELECT count(*) INTO active_seats FROM public.admin_staff_access WHERE active AND (expires_at IS NULL OR expires_at>now()) AND user_id<>p_user_id;
 IF active_seats>=seat_limit THEN RAISE EXCEPTION 'Active employee seat limit reached'; END IF;
 END IF;
 INSERT INTO public.admin_staff_access(user_id,permission_keys,active,expires_at,notes,created_by) VALUES(p_user_id,p_permission_keys,p_active,p_expires_at,coalesce(p_notes,''),actor)
 ON CONFLICT(user_id) DO UPDATE SET permission_keys=EXCLUDED.permission_keys,active=EXCLUDED.active,expires_at=EXCLUDED.expires_at,notes=EXCLUDED.notes,updated_at=now() RETURNING id INTO target_id;
 INSERT INTO public.admin_staff_directory(user_id,full_name,work_email,invitation_status,invited_by) VALUES(p_user_id,person.name,CASE WHEN person.phone IS NOT NULL AND person.phone<>'' THEN lower(person.phone||'@miniport.app') ELSE '' END,CASE WHEN p_active THEN 'active' ELSE 'revoked' END,actor)
 ON CONFLICT(user_id) DO UPDATE SET invitation_status=EXCLUDED.invitation_status,updated_at=now();
 INSERT INTO public.admin_staff_access_audit(actor_id,staff_user_id,action,details) VALUES(actor,p_user_id,'staff_access_saved',jsonb_build_object('active',p_active,'permission_keys',p_permission_keys,'expires_at',p_expires_at));
 RETURN target_id;
END; $$;
CREATE FUNCTION public.revoke_admin_staff_access(p_user_id uuid,p_permanently boolean DEFAULT false) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('miniport_admin_staff_seat_limit'));
 -- Keep a revoked marker even for "permanent" removal: an employee must never become a public login.
 UPDATE public.admin_staff_access SET active=false,updated_at=now() WHERE user_id=p_user_id;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.admin_staff_directory SET invitation_status='revoked',updated_at=now() WHERE user_id=p_user_id;
 INSERT INTO public.admin_staff_access_audit(actor_id,staff_user_id,action,details) VALUES(auth.uid(),p_user_id,'staff_access_revoked',jsonb_build_object('permanent',p_permanently));
 RETURN true;
END; $$;
CREATE FUNCTION public.set_staff_seat_limit(p_limit integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE seats integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Seat limit must be between 1 and 500'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('miniport_admin_staff_seat_limit'));
 PERFORM 1 FROM public.admin_workspace_settings WHERE id=true FOR UPDATE;
 SELECT count(*) INTO seats FROM public.admin_staff_access WHERE active AND (expires_at IS NULL OR expires_at>now());
 IF p_limit<seats THEN RAISE EXCEPTION 'Seat limit cannot be below active employee count'; END IF;
 UPDATE public.admin_workspace_settings SET max_active_staff=p_limit,updated_at=now(),updated_by=auth.uid() WHERE id=true;
 INSERT INTO public.admin_staff_access_audit(actor_id,action,details) VALUES(auth.uid(),'seat_limit_saved',jsonb_build_object('limit',p_limit));
 RETURN true;
END; $$;
CREATE FUNCTION public.staff_clock_in() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE result uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_active_staff(auth.uid()) THEN RAISE EXCEPTION 'Active employee access required'; END IF;
 INSERT INTO public.staff_attendance(staff_user_id,work_date,clock_in) VALUES(auth.uid(),(now() AT TIME ZONE 'Asia/Kolkata')::date,now()) RETURNING id INTO result;
 RETURN result;
END; $$;
CREATE FUNCTION public.staff_clock_out() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_active_staff(auth.uid()) THEN RAISE EXCEPTION 'Active employee access required'; END IF;
 UPDATE public.staff_attendance SET clock_out=now() WHERE staff_user_id=auth.uid() AND work_date=(now() AT TIME ZONE 'Asia/Kolkata')::date AND clock_out IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'No open attendance record for today'; END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text),public.revoke_admin_staff_access(uuid,boolean),public.set_staff_seat_limit(integer),public.staff_clock_in(),public.staff_clock_out() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.grant_admin_staff_access(uuid,text[],boolean,timestamptz,text),public.revoke_admin_staff_access(uuid,boolean),public.set_staff_seat_limit(integer),public.staff_clock_in(),public.staff_clock_out() TO authenticated,service_role;
NOTIFY pgrst,'reload schema';
