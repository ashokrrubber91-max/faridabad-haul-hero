# MiniPort production-readiness audit and implementation plan

The app already uses Lovable Cloud as its single backend. No new project and no replacement database. The pilot rules still apply: nothing goes live until the steps in this plan are done, and nothing is written to live data.

## What I checked for this plan

- The live database: 97 database updates are applied, but the repo holds 149 update files. Every table has row-level security switched on. The ride-offer table (`booking_dispatch_offers`) is missing. The function that hands a ride to the next driver (`dispatch_next_driver`) is missing. The scheduled-jobs extension (`pg_cron`) is not installed.
- The task list and recent changes, which record earlier checks: 64 unit tests passed, lint showed 0 errors and 17 warnings, and the preview builds.
- Server routes: the Razorpay webhook and the WhatsApp webhook.

## Already built and verified earlier (marked so in the task list)

- Sign-in, separate customer/driver/admin roles, admin-created accounts, and driver verification documents with review.
- Booking with fares set on the server: helpers at ₹250 each, ₹50 per extra stop, coupons, coins, scheduled bookings kept as "scheduled", and checks on booking input.
- Nearest-first ride feed (3, 6 and 10 km, then unlimited), live tracking screen, ride history tabs, Book Again, and delivery proof through short-lived private links.
- Chat limited to the people on the ride, with live updates. Driver online/offline switch. Daily Pass activation. Share-trip link fixed.
- Access fixes on profiles, bookings and chat messages. Pickup PIN and delivery code shown correctly.

## Built but not yet tested signed in (no test account was available)

Real booking end to end, driver pop-ups and push alerts, chat between two devices, the sender/receiver call button, share link, Razorpay test payment, voice booking, and wallet top-up/withdrawal.

## Missing or broken, by priority

### P0 – blocks a safe pilot

1. **Ride acceptance ignores the 20-second offer turn.** Today any nearby online driver can accept a ride, even with the wrong vehicle, and old offers stay open. The offer table and the next-driver function do not exist live. Fix: one database update that creates the offer table with access rules, `dispatch_next_driver`, and an `accept_booking` that accepts only the current offered driver within the window and with a matching vehicle, closes the winning offer and skips the others. Keep the current distance fallback only when no offer exists.
2. **Drift between repo and live database.** 52 update files are not applied, and some of them reference PostGIS, which is not installed. Fix: compare every unapplied file with the live database and sort it into: already applied, safe to apply, or replace with a new forward update. Never edit an applied file and never drop anything.
3. **Driver vehicle types are wrong.** Some drivers have a number plate stored as their vehicle type, and `driver_profiles.vehicle_type` is empty, so those drivers get no pop-ups. Fix: an admin-reviewed correction screen, or a mapping you approve. No automatic rewrite.

### P1 – needed for a full product

4. Scheduled rides: a timed job that releases rides 30 minutes before pickup and sends a 24-hour reminder (needs `pg_cron`, or a protected timed server route). Scheduled rides must have a secured online payment before they go to drivers.
5. Razorpay: check signature verification, duplicate-event handling, and that the amount matches the booking, using test mode only.
6. Waiting charges: one shared 90-minute allowance for loading plus unloading, then ₹2 per minute, settled on the server. Also bring back the extra-stop codes and the waiting-charges card on the trip screen.
7. Referral rewards: check abuse limits (same phone or device, self-referral) and that the reward is paid on the first completed ride.
8. Private storage for goods photos and audio so drafts reach the driver. Share Ride (pooling) stays off until shared-run capacity and payment safeguards exist.
9. Notifications: check that push device tokens register and that failed SMS/WhatsApp messages retry.

### P2 – quality

10. Fix the 17 lint warnings, trim broad `select('*')` reads, and run a fresh security scan and database linter, then fix what they find.
11. Database tests for the key access rules: customers cannot see other customers' rides, drivers see the PIN only at the right stage, users cannot give themselves roles, and wallet changes are all-or-nothing.

## How I will check each step

- Database changes: tested first inside a transaction that is rolled back (offer turn, wrong vehicle, timeout, 200 drivers accepting at once). Applied only after you approve, because the preview and the live app share one database.
- After each step: unit tests, the full-flow simulation, typecheck, lint and build.
- One signed-in pass as a customer and as a driver, once you sign in to the preview or name test accounts.

## Cannot be verified without your help

- Signed-in flows: need test customer and driver accounts.
- Real Razorpay payments: need test-mode keys confirmed in Secrets.
- Push and SMS on real phones.
- Load testing the real server: needs a separate test database.

## Order of work

P0-1, then P0-2, then P0-3, then P1 4 to 9, then P2. Each step leaves the app working.
