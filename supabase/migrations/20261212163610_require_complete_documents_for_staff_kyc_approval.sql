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
  if _decision = 'approved'::public.kyc_status and (
    _row.dl_front_url is null or _row.dl_back_url is null or _row.rc_url is null
    or _row.id_proof_url is null or _row.vehicle_photo_url is null
  ) then raise exception 'All required identity, driving licence, RC and vehicle documents must be present before approval'; end if;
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
revoke all on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) from public, anon;
grant execute on function public.staff_review_driver_kyc(uuid, public.kyc_status, text) to authenticated;