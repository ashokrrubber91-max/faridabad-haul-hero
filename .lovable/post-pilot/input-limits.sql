-- REVIEW ONLY: do not apply during the Faridabad pilot.
-- Existing rows are not scanned by NOT VALID constraints; new/updated rows are checked.
-- Run and review every SELECT below before applying this file or validating constraints.
-- Resolve legacy data manually only after the pilot and with an owner-approved cleanup plan.

-- PROFILES: name and phone
SELECT id, name
FROM public.profiles
WHERE name IS NULL
   OR length(btrim(name)) NOT BETWEEN 2 AND 80
   OR name ~ '[0-9<>]';

SELECT id, phone
FROM public.profiles
WHERE phone IS NULL
   OR phone !~ '^([+]?91)?[6-9][0-9]{9}$';

-- DRIVER KYC: names, vehicle plates and point-of-contact phone
SELECT driver_id, full_name, vehicle_number, poc_phone
FROM public.driver_kyc
WHERE full_name IS NULL
   OR length(btrim(full_name)) NOT BETWEEN 2 AND 80
   OR (vehicle_number IS NOT NULL AND
       upper(regexp_replace(vehicle_number, '[[:space:]-]', '', 'g')) !~
       '^([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})$')
   OR (poc_phone IS NOT NULL AND poc_phone !~ '^[6-9][0-9]{9}$');

-- DRIVER PROFILES: vehicle plate
SELECT user_id, vehicle_number
FROM public.driver_profiles
WHERE vehicle_number IS NOT NULL
  AND upper(regexp_replace(vehicle_number, '[[:space:]-]', '', 'g')) !~
      '^([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})$';

-- DRIVER BANK ACCOUNTS: holder name and IFSC
SELECT id, account_holder, ifsc
FROM public.driver_bank_accounts
WHERE account_holder IS NULL
   OR length(btrim(account_holder)) NOT BETWEEN 2 AND 80
   OR ifsc IS NULL
   OR upper(btrim(ifsc)) !~ '^[A-Z]{4}0[A-Z0-9]{6}$';

-- SAVED ADDRESSES: optional contact phone
SELECT id, contact_phone
FROM public.saved_addresses
WHERE contact_phone IS NOT NULL
  AND contact_phone !~ '^([+]?91)?[6-9][0-9]{9}$';

-- Apply only after the read-only reports above have been reviewed.
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_len
    CHECK (name IS NOT NULL AND length(btrim(name)) BETWEEN 2 AND 80) NOT VALID,
  ADD CONSTRAINT profiles_phone_format
    CHECK (phone IS NOT NULL AND phone ~ '^([+]?91)?[6-9][0-9]{9}$') NOT VALID;

ALTER TABLE public.driver_kyc
  ADD CONSTRAINT driver_kyc_full_name_len
    CHECK (full_name IS NOT NULL AND length(btrim(full_name)) BETWEEN 2 AND 80) NOT VALID,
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
    CHECK (ifsc IS NOT NULL AND upper(btrim(ifsc)) ~ '^[A-Z]{4}0[A-Z0-9]{6}$') NOT VALID,
  ADD CONSTRAINT driver_bank_holder_len
    CHECK (account_holder IS NOT NULL AND length(btrim(account_holder)) BETWEEN 2 AND 80) NOT VALID;

ALTER TABLE public.saved_addresses
  ADD CONSTRAINT saved_addresses_contact_phone_format
    CHECK (contact_phone IS NULL OR contact_phone ~ '^([+]?91)?[6-9][0-9]{9}$') NOT VALID;

-- After cleanup, rerun the SELECT reports. Only then consider VALIDATE CONSTRAINT.
-- Do not run VALIDATE while any legacy rows still violate the corresponding check.

-- SECURITY REVIEW ONLY (not applied):
-- apply_booking_wallet_deduction is SECURITY DEFINER and accepts caller-supplied
-- _customer_id. Before a separate post-pilot security change, require _customer_id = auth.uid()
-- inside the function body. Do not change wallet logic as part of this validation script.
