-- NOT APPLIED. Prepared during the physical-testing pilot; the owner chose to wait
-- until the pilot ends before adding storage for business/tax/bank/Terms data.
-- Apply after the pilot as a forward migration, only after a CA confirms the SAC,
-- the GST rate and the inter/intra-state rule, and the owner supplies the real
-- legal name, GSTIN, registered address and state code.
--
-- Until this is applied, src/lib/invoice.ts keeps TAX_PROFILE = null, so every
-- downloaded document is a payment receipt and the tax-invoice builder refuses to run.

-- Owner-managed singleton holding the business, tax, payout and Terms data.
create table if not exists public.business_tax_profile (
  id smallint primary key default 1 check (id = 1),
  legal_name text not null check (length(btrim(legal_name)) between 2 and 120),
  gstin text not null check (
    upper(replace(gstin, ' ', '')) ~ '^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z0-9][A-Z0-9]$'
  ),
  registered_address text not null check (length(btrim(registered_address)) between 10 and 300),
  state_code text not null check (state_code ~ '^\d{2}$'),
  sac text not null check (sac ~ '^\d{6}$'),
  gst_rate_percent numeric(4,2) not null check (gst_rate_percent between 0 and 28),
  gst_included_in_fare boolean not null default true,
  invoice_prefix text not null default 'MP' check (length(btrim(invoice_prefix)) between 1 and 12),
  bank_name text check (bank_name is null or length(btrim(bank_name)) between 2 and 80),
  bank_account_number text check (
    bank_account_number is null or bank_account_number ~ '^\d{8,18}$'
  ),
  bank_ifsc text check (bank_ifsc is null or bank_ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  terms_text text check (terms_text is null or length(terms_text) <= 40000),
  enabled boolean not null default false,
  verified_by uuid,
  verified_at timestamptz,
  updated_at timestamptz not null default now(),
  -- The state code in the GSTIN must match the registered state code.
  constraint business_tax_profile_state_matches_gstin
    check (left(upper(replace(gstin, ' ', '')), 2) = state_code)
);

-- One row per saved change, so a later review can see who set what and when.
create table if not exists public.business_tax_profile_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  changed jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.business_tax_profile enable row level security;
alter table public.business_tax_profile_audit enable row level security;

-- Nobody reads or writes these tables directly. Reads go through the RPC below
-- (and only while the profile is enabled); writes go through the admin-only RPC.
grant select on public.business_tax_profile to authenticated;
grant select on public.business_tax_profile_audit to authenticated;

create or replace function public.get_business_tax_profile()
returns json
language sql stable
security definer
set search_path = public
as $$
  select case
    when p.enabled then json_build_object(
      'legal_name', p.legal_name,
      'gstin', p.gstin,
      'registered_address', p.registered_address,
      'state_code', p.state_code,
      'sac', p.sac,
      'gst_rate_percent', p.gst_rate_percent,
      'gst_included_in_fare', p.gst_included_in_fare,
      'invoice_prefix', p.invoice_prefix,
      'enabled', p.enabled
    )
    else null
  end
  from public.business_tax_profile p
  where p.id = 1;
$$;

revoke all on function public.get_business_tax_profile() from public;
grant execute on function public.get_business_tax_profile() to authenticated;

-- Admin-only save. The role check runs inside the function, so a customer or
-- driver session cannot write the profile even with a valid session.
create or replace function public.admin_save_business_tax_profile(
  _legal_name text,
  _gstin text,
  _registered_address text,
  _state_code text,
  _sac text,
  _gst_rate_percent numeric,
  _gst_included_in_fare boolean,
  _invoice_prefix text,
  _bank_name text,
  _bank_account_number text,
  _bank_ifsc text,
  _terms_text text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Not allowed';
  end if;
  if not exists (
    select 1 from public.user_roles
    where user_id = v_actor and role = 'admin'
  ) then
    raise exception 'Not allowed';
  end if;

  insert into public.business_tax_profile (
    id, legal_name, gstin, registered_address, state_code, sac,
    gst_rate_percent, gst_included_in_fare, invoice_prefix,
    bank_name, bank_account_number, bank_ifsc, terms_text, enabled
  )
  values (
    1, btrim(_legal_name), upper(replace(_gstin, ' ', '')), btrim(_registered_address),
    _state_code, _sac, _gst_rate_percent, _gst_included_in_fare, btrim(_invoice_prefix),
    nullif(btrim(coalesce(_bank_name, '')), ''),
    nullif(regexp_replace(coalesce(_bank_account_number, ''), '\s', '', 'g'), ''),
    nullif(upper(btrim(coalesce(_bank_ifsc, ''))), ''),
    nullif(btrim(coalesce(_terms_text, '')), ''),
    false
  )
  on conflict (id) do update set
    legal_name = excluded.legal_name,
    gstin = excluded.gstin,
    registered_address = excluded.registered_address,
    state_code = excluded.state_code,
    sac = excluded.sac,
    gst_rate_percent = excluded.gst_rate_percent,
    gst_included_in_fare = excluded.gst_included_in_fare,
    invoice_prefix = excluded.invoice_prefix,
    bank_name = excluded.bank_name,
    bank_account_number = excluded.bank_account_number,
    bank_ifsc = excluded.bank_ifsc,
    terms_text = excluded.terms_text,
    updated_at = now();

  insert into public.business_tax_profile_audit (actor_id, changed)
  values (
    v_actor,
    json_build_object(
      'legal_name', _legal_name, 'gstin', _gstin, 'sac', _sac,
      'gst_rate_percent', _gst_rate_percent, 'enabled', false
    )
  );
end;
$$;

revoke all on function public.admin_save_business_tax_profile(
  text, text, text, text, text, numeric, boolean, text, text, text, text, text
) from public;
grant execute on function public.admin_save_business_tax_profile(
  text, text, text, text, text, numeric, boolean, text, text, text, text, text
) to authenticated;

-- A sequential per-financial-year invoice series, issued server-side and stored
-- once per booking. The client never builds an invoice number.
create table if not exists public.booking_invoices (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  invoice_number text not null unique,
  issued_at timestamptz not null default now()
);

alter table public.booking_invoices enable row level security;
