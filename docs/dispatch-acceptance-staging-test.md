# Dispatch acceptance hardening — isolated staging test plan

**Production safety:** Run only on a disposable Supabase branch or isolated staging database with synthetic accounts and bookings. Never run fixture inserts or concurrency tests against the live Faridabad database.

## Verified live baseline (5 Dec 2026)

- `booking_dispatch_offers`, `dispatch_next_driver(uuid)`, `accept_booking(uuid)`, and `admin_assign_driver(uuid,uuid)` exist.
- `pg_cron` is enabled. Scheduled dispatch jobs 1 and 3 run every minute; driver dispatch job 4 runs every 5 seconds.
- All three jobs recorded successful runs during the inspected 24-hour window; no non-successful runs were returned.
- `accept_booking` checks the active unexpired offer, wallet minimum, online/KYC state and service zone, but does not re-check the current approved vehicle type or serialize the same driver's accepts across different bookings.
- `admin_assign_driver` checks online/KYC and service zone, but does not re-check vehicle compatibility or use the same exclusive per-driver lock.
- This review-only SQL file addresses those gaps. It has **not** been applied.

## Required tests

1. **Valid driver accept:** online + approved KYC + wallet at least ₹100 + matching active vehicle + matching service zone + active unexpired offer. Exactly one booking becomes accepted; only that offer becomes accepted and other offers become skipped.
2. **Vehicle changed after offer:** create an offer, change the driver's current approved vehicle in staging, then accept. The RPC must reject and leave the booking pending.
3. **Inactive catalogue vehicle:** deactivate the driver's assigned vehicle after offer creation. Acceptance must reject.
4. **No / expired / declined offer:** each case must reject without changing the booking.
5. **Two drivers, one booking:** race two valid accepts in separate database sessions. Exactly one succeeds; the other sees the booking already accepted/closed.
6. **One driver, two bookings:** race accepts for two different bookings from the same driver. At most one succeeds; the second observes the active-trip guard after waiting for the shared profile-row lock.
7. **Admin assignment vehicle mismatch:** admin assignment to a driver with a different or inactive approved vehicle must reject without changing the booking.
8. **Admin vs driver race:** race admin assignment and driver acceptance for the same driver across different bookings. At most one active booking may be assigned.
9. **Admin role isolation:** non-admin callers cannot execute the admin assignment path; anonymous callers cannot execute either privileged function.
10. **Regression preservation:** wallet threshold, KYC/online gate, service-zone check, 20-second offer expiry, OTP stripping from driver acceptance response, and admin audit log remain intact.

## Acceptance criteria

- No driver has more than one non-cancelled `accepted` / `in_progress` booking after any race.
- No booking is accepted by a driver whose current approved active vehicle differs from the booking vehicle.
- A failed acceptance causes no booking assignment and no wallet/fare mutation.
- Function grants remain authenticated-only for the two RPCs; dispatch worker remains service-role-only.
- Re-run TypeScript, unit tests, lint, production build and Supabase security/performance advisors after the patch is installed on staging.
