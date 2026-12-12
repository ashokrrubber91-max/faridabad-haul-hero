create or replace function public.log_staff_config_change()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare _actor uuid := auth.uid(); _permission text; _old jsonb; _new jsonb; _row jsonb;
begin
  if _actor is null then if tg_op = 'DELETE' then return old; else return new; end if; end if;
  _permission := case tg_table_name
    when 'coupons' then 'coupons.manage'
    when 'vehicle_types' then 'fares.manage'
    when 'driver_incentive_config' then 'incentives.manage'
    else null end;
  if _permission is null or not public.has_admin_permission(_permission) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_op = 'DELETE' then _old := to_jsonb(old); _row := _old; _new := null;
  elsif tg_op = 'INSERT' then _new := to_jsonb(new); _row := _new; _old := null;
  else _old := to_jsonb(old); _new := to_jsonb(new); _row := _new; end if;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'config_' || tg_table_name || '_' || lower(tg_op),
    jsonb_build_object('table', tg_table_name, 'row_id', _row->>'id', 'old', _old, 'new', _new));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

revoke all on function public.log_staff_config_change() from public, anon, authenticated;
drop trigger if exists staff_audit_coupon_changes on public.coupons;
create trigger staff_audit_coupon_changes after insert or update or delete on public.coupons
for each row execute function public.log_staff_config_change();
drop trigger if exists staff_audit_vehicle_fare_changes on public.vehicle_types;
create trigger staff_audit_vehicle_fare_changes after insert or update or delete on public.vehicle_types
for each row execute function public.log_staff_config_change();
drop trigger if exists staff_audit_incentive_changes on public.driver_incentive_config;
create trigger staff_audit_incentive_changes after insert or update or delete on public.driver_incentive_config
for each row execute function public.log_staff_config_change();

create or replace function public.staff_update_business_profile(
  _legal_name text, _gstin text, _registered_address text, _state_code text,
  _sac text, _rate_percent numeric, _invoice_prefix text
)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  _actor uuid := auth.uid();
  _gstin text := upper(btrim(coalesce(_gstin, '')));
  _row public.business_billing_settings;
begin
  if _actor is null or not public.has_admin_permission('business.manage') then raise exception 'You do not have permission to edit business settings'; end if;
  if length(btrim(coalesce(_legal_name, ''))) < 3 then raise exception 'Enter the registered legal business name'; end if;
  if length(btrim(coalesce(_registered_address, ''))) < 10 then raise exception 'Enter the complete registered address'; end if;
  if coalesce(_state_code, '') !~ '^[0-9]{2}$' then raise exception 'State code must contain two digits'; end if;
  if _gstin <> '' and _gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then raise exception 'Enter a valid 15-character GSTIN'; end if;
  if _sac !~ '^[0-9]{6}$' then raise exception 'SAC must contain six digits'; end if;
  if _rate_percent is null or _rate_percent < 0 or _rate_percent > 28 then raise exception 'Tax rate must be between 0 and 28 percent'; end if;
  if coalesce(_invoice_prefix, '') !~ '^[A-Za-z0-9_-]{1,12}$' then raise exception 'Invoice prefix must be 1–12 letters, numbers, underscores or hyphens'; end if;
  update public.business_billing_settings set legal_name = btrim(_legal_name), gstin = nullif(_gstin, ''),
    registered_address = btrim(_registered_address), state_code = btrim(_state_code), sac = btrim(_sac),
    rate_percent = _rate_percent, invoice_prefix = upper(btrim(_invoice_prefix)),
    tax_profile_verified = false, updated_by = _actor, updated_at = now()
    where id is true returning * into _row;
  if not found then raise exception 'Business billing profile is not configured'; end if;
  insert into public.admin_staff_access_audit(actor_id, staff_user_id, action, details)
  values (_actor, _actor, 'business_billing_profile_updated',
    jsonb_build_object('legal_name', _row.legal_name, 'gstin_changed', true, 'state_code', _row.state_code,
      'sac', _row.sac, 'rate_percent', _row.rate_percent, 'tax_profile_verified', false));
  return jsonb_build_object('success', true, 'tax_profile_verified', false, 'updated_at', _row.updated_at);
end;
$function$;
revoke all on function public.staff_update_business_profile(text,text,text,text,text,numeric,text) from public, anon;
grant execute on function public.staff_update_business_profile(text,text,text,text,text,numeric,text) to authenticated;
