-- REVIEW ONLY: do not apply during the Faridabad pilot.
-- Existing invalid rows are preserved; NOT VALID checks new/updated rows only.
-- Before VALIDATE, run a violating-row report and resolve the six known legacy phone values.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_len
    CHECK (length(btrim(name)) BETWEEN 1 AND 80) NOT VALID,
  ADD CONSTRAINT profiles_phone_format
    CHECK (phone ~ '^(\\+?91)?[6-9][0-9]{9}$') NOT VALID;

ALTER TABLE public.driver_kyc
  ADD CONSTRAINT driver_kyc_full_name_len
    CHECK (length(btrim(full_name)) BETWEEN 2 AND 80) NOT VALID,
  ADD CONSTRAINT driver_kyc_vehicle_number_format
    CHECK (
      vehicle_number IS NULL OR
      upper(regexp_replace(vehicle_number, '[[:space:]-]', '', 'g')) ~
        '^([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})$'
    ) NOT VALID,
  ADD CONSTRAINT driver_kyc_poc_phone_format
    CHECK (poc_phone IS NULL OR poc_phone ~ '^[6-9][0-9]{9}$') NOT VALID;

ALTER TABLE public.driver_profiles
  ADD CONSTRAINT driver_profiles_vehicle_number_format
    CHECK (
      vehicle_number IS NULL OR
      upper(regexp_replace(vehicle_number, '[[:space:]-]', '', 'g')) ~
        '^([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})$'
    ) NOT VALID;

ALTER TABLE public.driver_bank_accounts
  ADD CONSTRAINT driver_bank_ifsc_format
    CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$') NOT VALID,
  ADD CONSTRAINT driver_bank_holder_len
    CHECK (length(btrim(account_holder)) BETWEEN 2 AND 80) NOT VALID;

ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format
    CHECK (contact_phone IS NULL OR contact_phone ~ '^(\\+?91)?[6-9][0-9]{9}$') NOT VALID;

-- SECURITY REVIEW ONLY (not applied):
-- apply_booking_wallet_deduction is SECURITY DEFINER and accepts caller-supplied
-- _customer_id. Before post-pilot rollout, require _customer_id = auth.uid() inside
-- the function body. Do not change wallet logic as part of this validation migration.
