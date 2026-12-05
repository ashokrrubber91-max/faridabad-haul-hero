# Dispatch acceptance regression — isolated staging only

**Not run against production.** The target Supabase project configured in `supabase/config.toml` must be accessible before verifying its deployed function definitions. The migration `20261205110000_restore_dispatch_acceptance_guards.sql` is a source-level correction only and has not been applied.

## Source-level regression identified

`20261107180000_nearest_first_dispatch_windows.sql` replaces `public.accept_booking(uuid)` but omits protections present in the earlier sequential-offer function:

- It does not require an active, unexpired row in `booking_dispatch_offers`.
- It does not re-check the driver's current approved active vehicle against the booking.
- It does not serialize two simultaneous accepts by the same driver across different bookings.
- It returns the booking row without clearing `pickup_otp` and `drop_otp`.

The correction preserves the nearest-first distance-window helper and restores these protections. It also applies the same per-driver lock and vehicle check to the admin assignment path.

## Required staging tests

Run only in a disposable Supabase branch with synthetic users, profiles, KYC records, wallet rows, vehicle catalogue rows, bookings and offers.

1. Matching approved vehicle + active 20-second offer + paid/COD booking + valid zone + wallet ≥ ₹100 + online/KYC approved: acceptance succeeds once.
2. No offer, another driver's offer, expired offer, declined offer: acceptance rejects; booking remains pending.
3. Driver vehicle changed after offer creation: acceptance rejects; booking remains pending.
4. Vehicle catalogue item disabled after offer creation: acceptance rejects.
5. Wrong vehicle, wrong service zone, offline driver or unapproved KYC: acceptance rejects.
6. Non-COD booking with unpaid/failed/refunded payment: acceptance rejects.
7. Expired booking: acceptance rejects.
8. Missing wallet row: treated as ₹0 and rejected (must not bypass the minimum).
9. Two drivers race for one booking in separate sessions: exactly one wins; the other is rejected.
10. One driver races two different bookings in separate sessions: at most one succeeds; the second observes the active-trip guard after waiting for the profile lock.
11. Admin assignment to wrong/inactive vehicle rejects; a matching online/approved driver succeeds and an audit row is written.
12. Admin assignment races with driver acceptance for the same driver: at most one active booking is assigned.
13. Driver acceptance RPC response contains neither pickup nor drop OTP.
14. Anonymous cannot execute either RPC; authenticated driver can execute accept only; authenticated non-admin cannot pass the admin role check.

## Release gate

- Confirm the configured project ref and compare deployed function definitions with repository migrations.
- Apply this migration to staging only.
- Run all tests above, including true two-session database races.
- Run security/performance advisors and verify function grants.
- Re-run GitHub typecheck, unit tests, lint, production build and dependency audit.
- Do not apply to production until the owner approves the staging evidence.
