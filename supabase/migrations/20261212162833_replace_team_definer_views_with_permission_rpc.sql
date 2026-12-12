-- Replace public SECURITY DEFINER views with a single permission-checked RPC.
CREATE OR REPLACE FUNCTION public.get_team_module_data(_module text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare _result jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in is required'; end if;

  case _module
    when 'dashboard' then
      if not public.has_admin_permission('dashboard.view') then raise exception 'Not authorised for dashboard'; end if;
      select jsonb_build_object(
        'booking_count', (select count(*)::integer from public.bookings),
        'pending_bookings', (select count(*)::integer from public.bookings where status = 'pending'::public.booking_status),
        'active_bookings', (select count(*)::integer from public.bookings where status = 'in_progress'::public.booking_status),
        'driver_count', (select count(*)::integer from public.user_roles where role = 'driver'::public.app_role),
        'online_drivers', (select count(*)::integer from public.profiles p join public.user_roles r on r.user_id = p.id where r.role = 'driver'::public.app_role and p.is_online is true)
      ) into _result;

    when 'bookings' then
      if not (public.has_admin_permission('bookings.view') or public.has_admin_permission('bookings.manage')) then raise exception 'Not authorised for bookings'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select b.id, b.customer_id, b.driver_id, b.status::text as status,
        b.pickup_address, b.drop_address, b.vehicle_type::text as vehicle_type,
        b.distance_km, b.fare, b.service_zone, b.scheduled_for, b.created_at
        from public.bookings b order by b.created_at desc limit 50) q;

    when 'drivers' then
      if not (public.has_admin_permission('drivers.view') or public.has_admin_permission('drivers.manage')
        or public.has_admin_permission('kyc.review') or public.has_admin_permission('bookings.manage')) then raise exception 'Not authorised for drivers'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
        p.kyc_status::text as kyc_status, p.is_online, p.service_zone,
        dp.vehicle_type, dp.vehicle_number, p.created_at
        from public.profiles p
        join public.user_roles r on r.user_id = p.id and r.role = 'driver'::public.app_role
        left join public.driver_profiles dp on dp.user_id = p.id
        order by p.created_at desc limit 100) q;

    when 'customers' then
      if not (public.has_admin_permission('customers.view') or public.has_admin_permission('customers.manage')) then raise exception 'Not authorised for customers'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
        p.onboarding_completed, p.created_at
        from public.profiles p
        join public.user_roles r on r.user_id = p.id and r.role = 'customer'::public.app_role
        order by p.created_at desc limit 100) q;

    when 'kyc' then
      if not public.has_admin_permission('kyc.review') then raise exception 'Not authorised for KYC'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.submitted_at desc), '[]'::jsonb) into _result
      from (select k.driver_id, k.full_name, k.city, k.vehicle_id, k.vehicle_number,
        k.status::text as status, k.rejection_reason, k.submitted_at, k.reviewed_at, k.updated_at,
        k.dl_front_url, k.dl_back_url, k.rc_url, k.id_proof_url, k.vehicle_photo_url,
        k.insurance_url, k.puc_url, k.number_plate_url
        from public.driver_kyc k order by k.submitted_at desc limit 100) q;

    when 'disputes' then
      if not public.has_admin_permission('disputes.manage') then raise exception 'Not authorised for disputes'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select i.id, i.booking_id, i.reporter_id, i.issue_type, i.created_at,
        i.resolved_at, i.resolved_by, i.resolution_note
        from public.trip_issues i order by i.created_at desc limit 100) q;

    when 'sms' then
      if not public.has_admin_permission('sms.view') then raise exception 'Not authorised for SMS logs'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select s.id, s.booking_id, s.recipient::text as recipient, s.event::text as event,
        s.status::text as status, right(regexp_replace(coalesce(s.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
        left(coalesce(s.error, ''), 240) as error, s.sent_at, s.created_at
        from public.sms_logs s order by s.created_at desc limit 100) q;

    when 'finance' then
      if not public.has_admin_permission('finance.view') then raise exception 'Not authorised for finance'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.business_date desc), '[]'::jsonb) into _result
      from (select (b.created_at at time zone 'Asia/Kolkata')::date as business_date,
        count(*)::integer as bookings,
        count(*) filter (where b.status = 'completed'::public.booking_status)::integer as completed_bookings,
        coalesce(sum(b.fare) filter (where b.payment_status = 'paid'::public.payment_status), 0)::numeric(14,2) as paid_fare_total
        from public.bookings b group by (b.created_at at time zone 'Asia/Kolkata')::date
        order by (b.created_at at time zone 'Asia/Kolkata')::date desc limit 60) q;

    when 'payouts' then
      if not (public.has_admin_permission('payouts.manage') or public.has_admin_permission('finance.view')) then raise exception 'Not authorised for payouts'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select w.id, w.driver_id, w.amount, w.method, w.status::text as status,
        right(coalesce(w.upi_id, ''), 4) as upi_last4, w.created_at, w.processed_at
        from public.withdrawal_requests w order by w.created_at desc limit 100) q;

    when 'broadcasts' then
      if not public.has_admin_permission('broadcast.send') then raise exception 'Not authorised for broadcasts'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select b.id, b.audience, b.title, b.recipient_count, b.channel, b.sms_status, b.created_at
        from public.broadcasts b order by b.created_at desc limit 50) q;

    when 'business' then
      if not public.has_admin_permission('business.manage') then raise exception 'Not authorised for business settings'; end if;
      select to_jsonb(q) into _result from
        (select b.id, b.document_mode, b.legal_name, b.gstin, b.registered_address,
          b.state_code, b.sac, b.rate_percent, b.invoice_prefix, b.tax_profile_verified, b.updated_at
         from public.business_billing_settings b where b.id is true limit 1) q;
      _result := coalesce(_result, 'null'::jsonb);

    when 'fares' then
      if not public.has_admin_permission('fares.manage') then raise exception 'Not authorised for fare settings'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.sort_order), '[]'::jsonb) into _result
      from (select v.id, v.label, v.capacity_label, v.weight_limit_kg, v.base_fare,
        v.per_km_fare, v.free_loading_minutes, v.free_unloading_minutes,
        v.overtime_rate_per_min, v.active, v.sort_order, v.updated_at
        from public.vehicle_types v order by v.sort_order) q;

    when 'incentives' then
      if not public.has_admin_permission('incentives.manage') then raise exception 'Not authorised for incentives'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.rides_required), '[]'::jsonb) into _result
      from (select i.id, i.rides_required, i.bonus_amount, i.label, i.active, i.created_at
        from public.driver_incentive_config i order by i.rides_required) q;

    when 'coupons' then
      if not public.has_admin_permission('coupons.manage') then raise exception 'Not authorised for coupons'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select c.id, c.code, c.kind::text as kind, c.value, c.min_fare, c.max_discount,
        c.max_uses, c.uses, c.active, c.expires_at, c.created_at
        from public.coupons c order by c.created_at desc) q;

    when 'audit' then
      if not public.has_admin_permission('audit.view') then raise exception 'Not authorised for audit history'; end if;
      select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]'::jsonb) into _result
      from (select a.id, a.actor_id, a.staff_user_id, a.action, a.details, a.created_at
        from public.admin_staff_access_audit a order by a.created_at desc limit 100) q;

    else
      raise exception 'Unknown employee module';
  end case;
  return _result;
end;
$function$
;

revoke all on function public.get_team_module_data(text) from public, anon;
grant execute on function public.get_team_module_data(text) to authenticated;

drop view if exists public.team_dashboard_metrics;
drop view if exists public.team_booking_overview;
drop view if exists public.team_driver_directory;
drop view if exists public.team_customer_directory;
drop view if exists public.team_kyc_queue;
drop view if exists public.team_dispute_queue;
drop view if exists public.team_sms_delivery;
drop view if exists public.team_finance_daily;
drop view if exists public.team_payout_queue;
drop view if exists public.team_broadcast_history;
drop view if exists public.team_business_profile;
drop view if exists public.team_vehicle_fares;
drop view if exists public.team_incentive_tiers;
drop view if exists public.team_coupon_list;
drop view if exists public.team_staff_audit;
