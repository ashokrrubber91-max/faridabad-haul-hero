# MiniPort live-schema preflight — 5 December 2026

**Purpose:** Reconcile the open booking-isolation, dispatch-acceptance, legal/GST and support work against the connected MiniPort Supabase project before deciding what can safely be merged or applied.

## Repository and project alignment

- Repository: `ashokrrubber91-max/faridabad-haul-hero`
- Branch: `main`
- Connected Supabase project: `tecubkfkeyllqxwpbvto` (ACTIVE_HEALTHY, ap-southeast-1)
- Corrected `supabase/config.toml` to use the connected project reference. The previous value, `dpxaelivsmszrneyitoy`, did not match any project returned by the connected Supabase account.
- This was a repository configuration change only. No database writes, migrations, deployment, or production-data changes were made.

## Read-only schema findings

The connected project reports 116 applied migrations, with the latest recorded version `20261107174950_rls_policy_performance_and_trigger_function_hardening`.

The following core dispatch relations exist: `bookings`, `booking_dispatch_offers`, `driver_profiles`, `driver_kyc`, `vehicle_types`, and `wallet_accounts`. The wallet table includes `cash_balance`.

The following prerequisites for PR #16's `20261205110000_restore_dispatch_acceptance_guards.sql` are **missing**:

- `public.audit_logs`
- `public.driver_in_dispatch_window(uuid, public.bookings)`

The migration's own preflight checks require both. It must not be applied until the missing prerequisites are deliberately designed, reconciled and tested in an isolated staging database. Do not bypass or remove the preflight just to force the migration through.

Additional deployed-function findings from read-only `pg_get_functiondef` inspection:

- Live `accept_booking(uuid)` requires the caller to be a driver, online and KYC-approved, and requires an active unexpired offer for that driver. It does **not** currently take a per-driver mutex, enforce the booking expiry or paid-online-payment condition, verify the driver's currently approved vehicle, or enforce the nearest-first dispatch window. The wallet-balance lookup also does not explicitly coalesce the no-wallet-row case.
- Live `admin_assign_driver(uuid, uuid)` locks the driver with `FOR SHARE`, not the per-driver update lock needed to serialize it with acceptance. Its function body inserts into `public.audit_logs`, which is absent from the live schema; if that insert is reached, the function call will fail and its transaction will roll back.
- Live `dispatch_next_driver(uuid)` uses PostGIS geography. The `location_geog` column exists and both `postgis` and `pg_cron` extensions are installed, so those prerequisites are present. The missing nearest-first helper remains a separate blocker for the proposed restoration migration.

The human-support migration currently exists at `drizzle/migrations/0018_human_support_and_grievance.sql`, but the live public schema does not contain its tables:

- `support_contact_settings`
- `support_conversations`
- `support_messages`
- `support_callback_requests`

Therefore the support UI/source code is present in GitHub, but persistent live support inbox, chat, callback and published grievance-contact storage is not yet operational on this database. The migration remains review-only; it has not been applied.

No separate disposable staging database was available in the connected project's branch listing. The only listed branch was the project's default `main` branch; its preview project was reported healthy, but this does not establish a separately provisioned, isolated test target.

## Security and access checks

- Supabase security checks returned **zero critical findings**.
- The warning-level security check reports 29 public `SECURITY DEFINER` functions executable by authenticated users. These need per-function authorization review. Do not blanket-revoke execution: several functions are application RPCs and must retain carefully scoped access.
- Read-only RLS inspection confirmed participant-scoped booking-message reads/writes and own-driver dispatch-offer reads. Booking update policies are broader and rely on role, ownership, KYC and status predicates; retain them for focused review rather than changing live policies without regression tests.
- No account, booking, payment, wallet, payout, driver location or customer record was modified.

## Open pull-request disposition

- **#1 Twilio:** safe explicit Verify service configuration and readiness changes have already been ported to `main`; the divergent PR remains open for review. Provider-failure quota resets were intentionally not ported because they could weaken abuse controls.
- **#2 Booking isolation / CI:** do not merge the large divergent branch wholesale. Its dispatch and RLS migration needs source/schema reconciliation and staging concurrency tests. CI coverage already runs unit tests and the in-memory 10k/20k simulation on `main`.
- **#7 Driver acceptance serialization:** older overlapping migration; do not apply independently.
- **#12 Dispatch / acceptance:** newer serialization migration remains unverified against the current deployed functions and must be tested in staging.
- **#16 Legal / GST / owner controls:** GSTIN checksum validation and tests have been ported. The acceptance-restoration migration's preflight currently fails against the connected schema. Tax-profile, owner-bank controls and dynamic legal publishing remain review-only until owner identity, bank verification, CA-approved tax classification and staging prerequisites are confirmed.

## Required next steps before production schema work

1. Provision or identify an isolated staging project and verify its project reference.
2. Reconcile the missing dispatch helper and audit-log schema with the actual nearest-first dispatch implementation.
3. Test concurrent driver accepts, admin assignment races, offer expiry, paid/COD eligibility, vehicle approval, KYC/online gating, zone checks and OTP response redaction using isolated test accounts.
4. Move the support migration into the correct deployment migration stream only after reviewing its policies, trigger behaviour and realtime publication; then test customer, driver and admin access in staging.
5. Have the owner supply and independently verify the legal entity, registered address, grievance contact and settlement-bank change procedure. Have a qualified CA confirm GST registration, SAC and applicable rate before enabling tax invoices.
6. Apply only reviewed, ordered migrations after staging passes and an explicit production-change window is approved.

## Verification state

- Latest `main` commit at this audit: `cb3aa83ad7349ae72ff7c2c1b772231df85394e5`.
- GitHub Actions CI for that exact commit: completed successfully (typecheck, unit tests, 10,000-driver/20,000-customer simulation, lint, production build and dependency audit).
- Format-and-verify workflow for that exact commit: completed successfully.
- The Supabase project-reference correction is included in this verified commit.
- This document records read-only findings; it does not certify a production launch or real-device end-to-end test.
