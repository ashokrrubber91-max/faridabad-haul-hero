-- NOT APPLIED. Prepared during the physical-testing pilot (no DB changes allowed).
-- Apply after the pilot via a forward migration. Zero existing violations on every
-- column below except profiles.phone (6 legacy rows), which is NOT VALID until cleaned.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_len CHECK (length(btrim(name)) BETWEEN 1 AND 80) NOT VALID,
  ADD CONSTRAINT profiles_phone_format CHECK (phone ~ '^(\+?91)?[6-9][0-9]{9}$') NOT VALID;
ALTER TABLE public.driver_kyc
  ADD CONSTRAINT driver_kyc_full_name_len CHECK (length(btrim(full_name)) BETWEEN 2 AND 80) NOT VALID,
  ADD CONSTRAINT driver_kyc_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(regexp_replace(vehicle_number,'[[:space:]-]','','g')) ~ '^([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(regexp_replace(vehicle_number,'[[:space:]-]','','g')) ~ '^([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80) NOT VALID;
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID;
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID;
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID;
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID;
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID;
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID;
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$');
ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format CHECK (vehicle_number IS NULL OR upper(replace(vehicle_number,' ','')) ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$');
ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  ADD CONSTRAINT driver_bank_holder_len CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80);
ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format CHECK (contact_phone IS NULL OR contact_phone ~ '^(\+?91)?[6-9][0-9]{9}$');

-- SECURITY (found in audit, NOT APPLIED): apply_booking_wallet_deduction is SECURITY DEFINER,
-- executable by any signed-in user and trusts the caller-supplied _customer_id, so one user
-- could trigger a wallet deduction on another customer's own booking. Fix after the pilot:
-- Caller is the signed-in user client (src/lib/routing.functions.ts), so keep EXECUTE and add at the top of the body:
--   IF _customer_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;

