-- Allow KYC reviewers to read private driver documents and review through a scoped RPC.
create policy "Staff with KYC permission read driver submissions"
on public.driver_kyc for select to authenticated
using (public.has_admin_permission('kyc.review'));

create policy "Staff with KYC permission read KYC files"
on storage.objects for select to authenticated
using (bucket_id = 'driver-kyc' and public.has_admin_permission('kyc.review'));

create or replace view public.team_kyc_queue with (security_barrier = true) as
select k.driver_id, k.full_name, k.city, k.vehicle_id, k.vehicle_number,
       k.status::text as status, k.rejection_reason, k.submitted_at, k.reviewed_at, k.updated_at,
       (k.dl_front_url is not null) as has_dl_front,
       (k.dl_back_url is not null) as has_dl_back,
       (k.rc_url is not null) as has_rc,
       (k.id_proof_url is not null) as has_id_proof,
       (k.vehicle_photo_url is not null) as has_vehicle_photo,
       (k.insurance_url is not null) as has_insurance,
       (k.puc_url is not null) as has_puc,
       k.dl_front_url, k.dl_back_url, k.rc_url, k.id_proof_url,
       k.vehicle_photo_url, k.insurance_url, k.puc_url, k.number_plate_url
from public.driver_kyc k
where public.has_admin_permission('kyc.review');

create or replace function public.driver_kyc_protect_review()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  if auth.uid() is null
     or public.has_role(auth.uid(), 'admin'::public.app_role)
     or public.has_admin_permission('kyc.review') then
    return new;
  end if;
  new.status := old.status;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;
  new.rejection_reason := old.rejection_reason;
  new.driver_id := old.driver_id;
  return new;
end;
$function$;

create or replace function public.staff_review_driver_kyc(
  _driver_id uuid, _decision public.kyc_status, _reason text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _row public.driver_kyc;
begin
  if _actor is null or not public.has_admin_permission('kyc.review') then raise exception 'You do not have permission to review driver KYC'; end if;
  if _decision not in ('approved'::public.kyc_status, 'rejected'::public.kyc_status) then raise exception 'Decision must be approved or rejected'; end if;
  if _decision = 'rejected'::public.kyc_status and coalesce(length(btrim(_reason)), 0) < 4 then raise exception 'Add a rejection reason the applicant can act on'; end if;
  select * into _row from public.driver_kyc where driver_id = _driver_id for update;
  if not found then raise exception 'KYC application not found'; end if;
  update public.driver_kyc set status = _decision,
    rejection_reason = case when _decision = 'rejected'::public.kyc_status then left(btrim(_reason), 500) else null end,
    reviewed_at = now(), reviewed_by = _actor
  where driver_id = _driver_id returning * into _row;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_kyc_reviewed', jsonb_build_object('driver_id', _driver_id, 'decision', _decision::text));
  return jsonb_build_object('driver_id', _row.driver_id, 'status', _row.status::text,
    'reviewed_at', _row.reviewed_at, 'rejection_reason', _row.rejection_reason);
end;
$function$;

drop function public.staff_assign_driver(uuid, uuid);
create function public.staff_assign_driver(_booking_id uuid, _driver_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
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
  return jsonb_build_object('booking_id', _b.id, 'driver_id', _b.driver_id, 'status', _b.status::text, 'updated_at', _b.updated_at);
end;
$function$;

drop function public.staff_set_driver_online(uuid, boolean);
create function public.staff_set_driver_online(_driver_id uuid, _is_online boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _profile public.profiles;
begin
  if _actor is null or not public.has_admin_permission('drivers.manage') then raise exception 'You do not have permission to change driver availability'; end if;
  if not public.has_role(_driver_id, 'driver'::public.app_role) then raise exception 'Driver account not found'; end if;
  select * into _profile from public.profiles where id = _driver_id for update;
  if _is_online and not public.is_kyc_approved(_driver_id) then raise exception 'Only KYC-approved drivers can be marked online'; end if;
  update public.profiles set is_online = _is_online,
    active_mode = case when _is_online then 'driver'::public.active_mode else active_mode end,
    updated_at = now() where id = _driver_id returning * into _profile;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'driver_availability_changed', jsonb_build_object('driver_id', _driver_id, 'is_online', _is_online));
  return jsonb_build_object('driver_id', _profile.id, 'is_online', _profile.is_online, 'kyc_status', _profile.kyc_status::text);
end;
$function$;

revoke all on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) to authenticated;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;
