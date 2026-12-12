-- Permission-scoped employee workspaces. Views expose only fields needed by each module;
-- base customer/driver/booking tables remain protected by their existing RLS policies.
create or replace view public.team_dashboard_metrics with (security_barrier = true) as
select
  (select count(*)::integer from public.bookings) as booking_count,
  (select count(*)::integer from public.bookings where status = 'pending'::public.booking_status) as pending_bookings,
  (select count(*)::integer from public.bookings where status = 'in_progress'::public.booking_status) as active_bookings,
  (select count(*)::integer from public.user_roles where role = 'driver'::public.app_role) as driver_count,
  (select count(*)::integer from public.profiles p join public.user_roles r on r.user_id = p.id where r.role = 'driver'::public.app_role and p.is_online is true) as online_drivers
where public.has_admin_permission('dashboard.view');

create or replace view public.team_booking_overview with (security_barrier = true) as
select b.id, b.customer_id, b.driver_id, b.status::text as status,
       b.pickup_address, b.drop_address, b.vehicle_type::text as vehicle_type,
       b.distance_km, b.fare, b.service_zone, b.scheduled_for, b.created_at
from public.bookings b
where public.has_admin_permission('bookings.view') or public.has_admin_permission('bookings.manage');

create or replace view public.team_driver_directory with (security_barrier = true) as
select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       p.kyc_status::text as kyc_status, p.is_online, p.service_zone,
       dp.vehicle_type, dp.vehicle_number, p.created_at
from public.profiles p
join public.user_roles r on r.user_id = p.id and r.role = 'driver'::public.app_role
left join public.driver_profiles dp on dp.user_id = p.id
where public.has_admin_permission('drivers.view')
   or public.has_admin_permission('drivers.manage')
   or public.has_admin_permission('kyc.review');

create or replace view public.team_customer_directory with (security_barrier = true) as
select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       p.onboarding_completed, p.created_at
from public.profiles p
join public.user_roles r on r.user_id = p.id and r.role = 'customer'::public.app_role
where public.has_admin_permission('customers.view') or public.has_admin_permission('customers.manage');

create or replace view public.team_kyc_queue with (security_barrier = true) as
select k.driver_id, k.full_name, k.city, k.vehicle_id, k.vehicle_number,
       k.status::text as status, k.rejection_reason, k.submitted_at, k.reviewed_at, k.updated_at,
       (k.dl_front_url is not null) as has_dl_front,
       (k.dl_back_url is not null) as has_dl_back,
       (k.rc_url is not null) as has_rc,
       (k.id_proof_url is not null) as has_id_proof,
       (k.vehicle_photo_url is not null) as has_vehicle_photo,
       (k.insurance_url is not null) as has_insurance,
       (k.puc_url is not null) as has_puc
from public.driver_kyc k
where public.has_admin_permission('kyc.review');

create or replace view public.team_dispute_queue with (security_barrier = true) as
select i.id, i.booking_id, i.reporter_id, i.issue_type, i.created_at,
       i.resolved_at, i.resolved_by, i.resolution_note
from public.trip_issues i
where public.has_admin_permission('disputes.manage');

create or replace view public.team_sms_delivery with (security_barrier = true) as
select s.id, s.booking_id, s.recipient::text as recipient, s.event::text as event,
       s.status::text as status,
       right(regexp_replace(coalesce(s.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       left(coalesce(s.error, ''), 240) as error, s.sent_at, s.created_at
from public.sms_logs s
where public.has_admin_permission('sms.view');

create or replace view public.team_finance_daily with (security_barrier = true) as
select (b.created_at at time zone 'Asia/Kolkata')::date as business_date,
       count(*)::integer as bookings,
       count(*) filter (where b.status = 'completed'::public.booking_status)::integer as completed_bookings,
       coalesce(sum(b.fare) filter (where b.payment_status = 'paid'::public.payment_status), 0)::numeric(14,2) as paid_fare_total
from public.bookings b
where public.has_admin_permission('finance.view')
group by (b.created_at at time zone 'Asia/Kolkata')::date;

create or replace view public.team_payout_queue with (security_barrier = true) as
select w.id, w.driver_id, w.amount, w.method, w.status::text as status,
       right(coalesce(w.upi_id, ''), 4) as upi_last4, w.created_at, w.processed_at
from public.withdrawal_requests w
where public.has_admin_permission('payouts.manage') or public.has_admin_permission('finance.view');

create or replace view public.team_broadcast_history with (security_barrier = true) as
select b.id, b.audience, b.title, b.recipient_count, b.channel, b.sms_status, b.created_at
from public.broadcasts b
where public.has_admin_permission('broadcast.send');

create or replace view public.team_business_profile with (security_barrier = true) as
select b.id, b.document_mode, b.legal_name, b.gstin, b.registered_address,
       b.state_code, b.sac, b.rate_percent, b.invoice_prefix,
       b.tax_profile_verified, b.updated_at
from public.business_billing_settings b
where public.has_admin_permission('business.manage');

create or replace view public.team_vehicle_fares with (security_barrier = true) as
select v.id, v.label, v.capacity_label, v.weight_limit_kg, v.base_fare,
       v.per_km_fare, v.free_loading_minutes, v.free_unloading_minutes,
       v.overtime_rate_per_min, v.active, v.sort_order, v.updated_at
from public.vehicle_types v
where public.has_admin_permission('fares.manage');

create or replace view public.team_incentive_tiers with (security_barrier = true) as
select i.id, i.rides_required, i.bonus_amount, i.label, i.active, i.created_at
from public.driver_incentive_config i
where public.has_admin_permission('incentives.manage');

create or replace view public.team_coupon_list with (security_barrier = true) as
select c.id, c.code, c.kind::text as kind, c.value, c.min_fare, c.max_discount,
       c.max_uses, c.uses, c.active, c.expires_at, c.created_at
from public.coupons c
where public.has_admin_permission('coupons.manage');

create or replace view public.team_staff_audit with (security_barrier = true) as
select a.id, a.actor_id, a.staff_user_id, a.action, a.details, a.created_at
from public.admin_staff_access_audit a
where public.has_admin_permission('audit.view');

revoke all on public.team_dashboard_metrics, public.team_booking_overview,
  public.team_driver_directory, public.team_customer_directory, public.team_kyc_queue,
  public.team_dispute_queue, public.team_sms_delivery, public.team_finance_daily,
  public.team_payout_queue, public.team_broadcast_history, public.team_business_profile,
  public.team_vehicle_fares, public.team_incentive_tiers, public.team_coupon_list,
  public.team_staff_audit from public, anon;
grant select on public.team_dashboard_metrics, public.team_booking_overview,
  public.team_driver_directory, public.team_customer_directory, public.team_kyc_queue,
  public.team_dispute_queue, public.team_sms_delivery, public.team_finance_daily,
  public.team_payout_queue, public.team_broadcast_history, public.team_business_profile,
  public.team_vehicle_fares, public.team_incentive_tiers, public.team_coupon_list,
  public.team_staff_audit to authenticated;

create policy "Staff with coupon permission manage coupons" on public.coupons for all to authenticated
using (public.has_admin_permission('coupons.manage'))
with check (public.has_admin_permission('coupons.manage'));

create policy "Staff with fare permission manage vehicle types" on public.vehicle_types for all to authenticated
using (public.has_admin_permission('fares.manage'))
with check (public.has_admin_permission('fares.manage'));

create policy "Staff with incentive permission manage tiers" on public.driver_incentive_config for all to authenticated
using (public.has_admin_permission('incentives.manage'))
with check (public.has_admin_permission('incentives.manage'));

create or replace function public.staff_resolve_trip_issue(_issue_id uuid, _resolution_note text)
returns public.trip_issues language plpgsql security definer set search_path = ''
as $function$
declare _issue public.trip_issues; _actor uuid := auth.uid();
begin
  if _actor is null or not public.has_admin_permission('disputes.manage') then raise exception 'You do not have permission to resolve trip issues'; end if;
  if length(coalesce(btrim(_resolution_note), '')) < 2 then raise exception 'Add a resolution note'; end if;
  select * into _issue from public.trip_issues where id = _issue_id for update;
  if not found then raise exception 'Trip issue not found'; end if;
  if _issue.resolved_at is not null then return _issue; end if;
  update public.trip_issues set resolved_at = now(), resolved_by = _actor,
    resolution_note = left(btrim(_resolution_note), 500)
    where id = _issue_id returning * into _issue;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'trip_issue_resolved', jsonb_build_object('issue_id', _issue_id, 'resolution_note', left(btrim(_resolution_note), 500)));
  return _issue;
end; $function$;

create or replace function public.staff_assign_driver(_booking_id uuid, _driver_id uuid)
returns public.bookings language plpgsql security definer set search_path = ''
as $function$
declare _b public.bookings; _driver public.profiles; _actor uuid := auth.uid();
begin
  if _actor is null or not public.has_admin_permission('bookings.manage') then raise exception 'You do not have permission to assign drivers'; end if;
  select * into _driver from public.profiles where id = _driver_id for share;
  if not found or not public.has_role(_driver_id, 'driver'::public.app_role)
    or _driver.kyc_status <> 'approved'::public.kyc_status or _driver.is_online is not true then
    raise exception 'Driver must be online and approved to take trips';
  end if;
  if exists (select 1 from public.bookings b where b.driver_id = _driver_id
    and b.status in ('accepted'::public.booking_status, 'in_progress'::public.booking_status) and b.id <> _booking_id) then
    raise exception 'That driver is already on a trip';
  end if;
  select * into _b from public.bookings where id = _booking_id for update;
  if not found then raise exception 'Trip not found'; end if;
  if _b.status <> 'pending'::public.booking_status or _b.cancelled_at is not null then raise exception 'Trip is no longer searching for a driver'; end if;
  if _b.service_zone is distinct from _driver.service_zone then raise exception 'Driver is outside the trip service zone'; end if;
  update public.bookings set driver_id = _driver_id, status = 'accepted'::public.booking_status, updated_at = now()
    where id = _booking_id returning * into _b;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'booking_driver_assigned', jsonb_build_object('booking_id', _booking_id, 'driver_id', _driver_id));
  return _b;
end; $function$;

create or replace function public.staff_set_driver_online(_driver_id uuid, _is_online boolean)
returns public.profiles language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _profile public.profiles;
begin
  if _actor is null or not public.has_admin_permission('drivers.manage') then raise exception 'You do not have permission to change driver availability'; end if;
  if not public.has_role(_driver_id, 'driver'::public.app_role) then raise exception 'Driver account not found'; end if;
  update public.profiles set is_online = _is_online,
    active_mode = case when _is_online then 'driver'::public.active_mode else active_mode end,
    updated_at = now() where id = _driver_id returning * into _profile;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_availability_changed', jsonb_build_object('driver_id', _driver_id, 'is_online', _is_online));
  return _profile;
end; $function$;

create or replace function public.staff_send_broadcast(_audience text, _title text, _body text, _idempotency_key text default null)
returns public.broadcasts language plpgsql security definer set search_path = ''
as $function$
declare _broadcast public.broadcasts; _actor uuid := auth.uid(); _count integer := 0;
  _key text := nullif(btrim(coalesce(_idempotency_key, '')), '');
begin
  if _actor is null or not public.has_admin_permission('broadcast.send') then raise exception 'You do not have permission to send broadcasts'; end if;
  if _audience not in ('customer', 'driver', 'all') then raise exception 'Choose a valid audience'; end if;
  if btrim(coalesce(_title, '')) = '' or btrim(coalesce(_body, '')) = '' then raise exception 'Title and message are both required'; end if;
  if _key is not null then select * into _broadcast from public.broadcasts where idempotency_key = _key; if found then return _broadcast; end if; end if;
  insert into public.broadcasts(audience, title, body, idempotency_key, created_by)
    values (_audience, left(btrim(_title), 120), left(btrim(_body), 1000), _key, _actor) returning * into _broadcast;
  with targets as (
    select distinct ur.user_id from public.user_roles ur
    where (_audience = 'all' and ur.role in ('customer'::public.app_role, 'driver'::public.app_role))
      or (_audience = 'customer' and ur.role = 'customer'::public.app_role)
      or (_audience = 'driver' and ur.role = 'driver'::public.app_role)
  ), inserted as (
    insert into public.notifications(user_id, broadcast_id, title, body, kind)
    select t.user_id, _broadcast.id, _broadcast.title, _broadcast.body, 'broadcast' from targets t returning 1
  ) select count(*) into _count from inserted;
  update public.broadcasts set recipient_count = _count where id = _broadcast.id returning * into _broadcast;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'broadcast_sent', jsonb_build_object('broadcast_id', _broadcast.id, 'audience', _audience, 'recipient_count', _count));
  return _broadcast;
end; $function$;

create or replace function public.staff_process_withdrawal(p_request_id uuid, p_status text, p_utr_number text default null, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _request public.withdrawal_requests; _status public.withdrawal_status;
  _utr text := nullif(btrim(coalesce(p_utr_number, '')), ''); _reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if _actor is null or not public.has_admin_permission('payouts.manage') then raise exception 'You do not have permission to process payouts'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'Invalid payout status'; end if;
  if p_status = 'approved' then _status := 'paid'::public.withdrawal_status; if _utr is null then raise exception 'UTR / transaction reference is required'; end if;
  else _status := 'rejected'::public.withdrawal_status; if _reason is null then raise exception 'Rejection reason is required'; end if; end if;
  select * into _request from public.withdrawal_requests where id = p_request_id for update;
  if not found then raise exception 'Withdrawal request not found'; end if;
  if _request.status <> 'requested'::public.withdrawal_status then raise exception 'This withdrawal has already been processed'; end if;
  if _status = 'rejected'::public.withdrawal_status then
    insert into public.wallet_accounts(user_id, coins_balance, cash_balance) values (_request.driver_id, 0, 0) on conflict (user_id) do nothing;
    update public.wallet_accounts set cash_balance = cash_balance + _request.amount, updated_at = now() where user_id = _request.driver_id;
    insert into public.wallet_transactions(user_id, delta, reason) values (_request.driver_id, _request.amount, 'Withdrawal rejected — refund');
  end if;
  update public.withdrawal_requests set status = _status,
    utr_number = case when _status = 'paid'::public.withdrawal_status then _utr else null end,
    rejection_reason = case when _status = 'rejected'::public.withdrawal_status then _reason else null end,
    processed_at = now() where id = p_request_id returning * into _request;
  insert into public.notifications(user_id, title, body, kind)
  values (_request.driver_id,
    case when _status = 'paid'::public.withdrawal_status then 'Withdrawal approved' else 'Withdrawal rejected' end,
    case when _status = 'paid'::public.withdrawal_status
      then 'Your withdrawal of ₹' || round(_request.amount, 0)::text || ' has been approved. UTR: ' || _request.utr_number
      else 'Your withdrawal of ₹' || round(_request.amount, 0)::text || ' was rejected. ' || _request.rejection_reason || ' The amount has been returned to your wallet.' end,
    'withdrawal');
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'payout_processed', jsonb_build_object('request_id', _request.id, 'status', _request.status, 'amount', _request.amount));
  return jsonb_build_object('success', true, 'request_id', _request.id, 'status', _request.status,
    'amount', _request.amount, 'utr_number', _request.utr_number, 'rejection_reason', _request.rejection_reason);
end; $function$;

revoke all on function public.staff_resolve_trip_issue(uuid, text) from public, anon;
revoke all on function public.staff_assign_driver(uuid, uuid) from public, anon;
revoke all on function public.staff_set_driver_online(uuid, boolean) from public, anon;
revoke all on function public.staff_send_broadcast(text, text, text, text) from public, anon;
revoke all on function public.staff_process_withdrawal(uuid, text, text, text) from public, anon;
grant execute on function public.staff_resolve_trip_issue(uuid, text) to authenticated;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;
grant execute on function public.staff_send_broadcast(text, text, text, text) to authenticated;
grant execute on function public.staff_process_withdrawal(uuid, text, text, text) to authenticated;
