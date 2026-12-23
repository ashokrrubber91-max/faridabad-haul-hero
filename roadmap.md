# MiniPort roadmap

## Admin HR recording repair — 17 December 2026

- [x] Replace missing staff-storage errors with explicit unavailable states in team access, HR operations and employee self-service; hide unusable actions and preserve retry.
- [x] Isolated 360px browser check verifies all three notices, normal controls after retry, permission-error handling and no overflow; zero live writes. Regression suite and changed-file lint pass.
- [x] Reviewed Team Access/HR storage installed after explicit approval; real employee login/HR exercise remains blocked by no safe account.

## Shortcut booking contact repair — 14 December 2026

- [x] Confirmed repeat, voice and historical saved-address pickups omit required sender mobiles.
- [x] Collect sender contacts before review/submission, pause voice countdown and preserve server validation.
- [x] Isolated browser verified Book again reaches review after contact confirmation and phone-free saved pickup opens confirmation; no live writes. 117 regression tests pass.

## Billing and support verification — 11–12 December 2026

- [x] Isolated real-screen checks: sample tax invoice/receipt, settings save/readback, customer message, callback, admin reply/status and accurate mobile; no production writes.
- [x] Fixed invoice prefix/paise rounding, billing field validation, profile-phone hydration and admin support identity display.
- [x] Installed approved support and billing storage after preflight; verified RLS/publication and blank receipt-only settings; no dummy data or existing record changes.
- [x] Verified schema and recorded detailed evidence/blockers in `docs/billing-support-verification.md`; 114 tests and isolated browser flows pass.
- [ ] Real customer/admin persistence, push and realtime delivery — blocked by no requester app account and no authorisation to create/promote test accounts or insert synthetic production tickets.
- [ ] Live tax invoice issuance and delegated support staff — blocked by owner/CA verification, compliant invoice issuance and absent staff permission infrastructure.

## Launch audit — 9–10 December 2026

- [x] Audited customer, driver and admin source, live schema/aggregate state and signed-out desktop/mobile screens; report in `docs/launch-audit.md`. No live writes or deployments.
- [x] Corrected missing-support availability states with three regression tests; preserved existing booking and financial behaviour.
- [x] Basic security and production dependency checks passed; final preview build OK, all 96 tests passed, full lint completed with 0 errors and 17 warnings after excluding compiler cache. Contact fallback verified at desktop/mobile sizes.
- [ ] Full authenticated physical flows and database race/RLS checks — blocked by unavailable safe session/isolated environment and shared pilot no-write restriction.
- [ ] Phone verification and payment callbacks — blocked by missing provider verification and webhook-signing setup.
- [ ] Approved legal/contact/tax facts and missing support/staff capabilities — blocked by owner review and post-pilot backend installation approval.
- [ ] Reliable unattended dispatch expiry/advancement, realtime delivery and GPS/push — blocked by unverified scheduling, publication gaps and no fresh driver/device state.
- [ ] Historical payment/trip reconciliation — blocked by authorised owner review; never auto-repair money or trips during audit.
- [ ] Deep security result — scan started, result pending.

## GST receipt, owner panel and input rules — source/preview only (5 December 2026)

- [x] Customers download a payment receipt, never a tax invoice: `src/lib/invoice.ts` keeps `TAX_PROFILE = null`, so `buildBookingDocument` returns a receipt carrying no GST rate, CGST/SGST split, SAC code or supplier GSTIN, and `buildInvoiceHtml` refuses to run without a verified profile. The My Rides button and the page description now say "Payment Receipt".
- [x] Checked in a browser: the rendered receipt shows the amount paid, booking reference, route, payment method and the "not a GST tax invoice" footer, with no tax wording and no layout damage.
- [x] Booking sender/receiver contacts use the shared rules: a mobile normalises to 10 digits, landlines and short numbers are refused, names follow `personNameSchema`. Applied in the pin dialog and in the `createBooking` server validator through `bookingPlaceSchema`.
- [x] `adminCreateAccount` uses `personNameSchema` and `indianMobileSchema` instead of its own looser patterns.
- [x] Admin "Business & Tax" tab is read-only: business/tax fields, payout bank fields and the Terms text box are disabled, with the reason on screen. The owner chose to wait until the pilot ends, so nothing saves.
- [x] Draft storage for that panel is saved for review in `.lovable/post-pilot/tax-profile.sql` (business/tax singleton, audit row, sequential invoice series, admin-only SECURITY DEFINER save). Not applied.
- [x] Home page footer links to Terms, Privacy and Delete account.
- [x] Checks: 81 tests pass (new `tests/receipt.test.js`, `tests/booking-contacts.test.js`), typecheck clean, changed-file lint clean, preview build OK.
- [ ] Owner panel saving — waits until the pilot ends and the tax-profile migration is approved, plus a chartered accountant's confirmation of the SAC code and rate and the owner's real legal name, GSTIN, registered address and bank account.
- [ ] Signed-in checks (receipt download from My Rides, the new admin tab, contact validation in a live booking) — no preview account is available: `lovable auth-session --self` reports no matching app user, and creating one with an admin role would write to the shared pilot database, which the testing-phase rule forbids.
- [ ] `public/terms.html` and `public/privacy.html` still need the owner's legal entity, address, grievance officer and refund policy; none of it was invented.

## Monitoring follow-up — source/preview only (9 November 2026)

- [x] Restore driver sender/receiver calling from participant-scoped pickup/drop stop records, including single-stop trips; keep intermediate-stop verification and historical note contacts working. Endpoint records are excluded from stop OTP/completion checks.
- [ ] Ride acceptance regression confirmed in source and the live function: no offer gate/settlement or vehicle check. Live offer table and dispatch-next function are absent; restoring sequential offers needs an approved plan and isolated test backend. Do not apply production migrations during the pilot.
- [x] Reproduced missing single-stop sender before editing and reran the same check successfully afterward. Full unit suite: 64 passed, 0 failed, including 7 contact tests; full lint: 0 errors, 17 warnings. Preview harness reports build OK. No database writes/migrations/deployments or manual typecheck/build commands.
- [ ] Authenticated real-trip call-button verification — own-account session mint failed (no matching auth user); needs a signed-in preview driver with an existing safe active trip. No arbitrary account or live booking created.

## Driver feed + migration safety (9 November 2026)

- [x] `get_open_driver_bookings` was defined in a repo migration but never applied, so the fail-closed driver feed would have shown no rides. Applied a nearest-first version live (OTP/phone stripped, zone, passes, distance window). Verified in a rolled-back transaction: near driver sees a new ride at once, far driver after 60s, no customer phone in the payload.
- [x] Removed the "duplicate trigger" drops from `20261107180000_repair_dispatch_...`: the live database has no duplicates and those drops would stop completion coins and SMS.
- [ ] That repair migration still references PostGIS (`location_geog`, `ST_Distance`) and `booking_dispatch_offers`, which do not exist live; its `dispatch_next_driver` cannot run. Nothing calls it. Do not rely on it.
- [ ] Of the 20261107* and 20261012134500 migrations only the dispatch-window and feed functions were applied (directly). Review the rest before applying.

## Nearest-first dispatch (7 November 2026)

- [x] Rides open by distance from the pickup and widen with age: 3 km (0-20s), 6 km (20-40s), 10 km (40-60s), then distance-unrestricted. `accept_booking` enforces distance only; the driver app additionally matches vehicle for display. Applied to the live database; migration `20261107180000_nearest_first_dispatch_windows.sql`. Audit correction (9 November): earlier exclusive-offer checks/settlement were not preserved and vehicle is not checked on acceptance; restoration is pending the monitoring plan.
- [x] Push alerts go to the 15 nearest eligible drivers (`nearest_dispatch_drivers`, service role only) instead of an arbitrary first 500; falls back to zone/vehicle matching when no driver has a fresh location.
- [x] Verified in a rolled-back transaction on the live database: near/mid/far/no-location drivers at ride ages 0/25/45/70s behave as specified, and 200 simultaneous-style accepts give exactly one winner.
- [ ] A driver without a location fix from the last 5 minutes only sees a ride after 60s. Keep driver location sharing on.
- [ ] Not yet exercised on a real device with a signed-in driver.

## Booking enhancements — preview/source only (24 October 2026)

- [x] Confirmed three features: 25% discount on matched loads, immediate standard-fare dispatch without a match; ₹1 per coin.
- [x] Added tested capacity/itinerary/pricing planning rules and a capacity-aware part-load preview. Sharing remains disabled, with no fake matches or fare writes.
- [ ] Actual pooled dispatch/acceptance/tracking/settlement — blocked by no isolated test backend and absent atomic shared-run/capacity/payment capability. No production schema or records changed.
- [x] Offers & Coins opens from form and review with real promo validation, custom coin redemption, shared parent state and a dedicated typed cash/coins query (avoids the old wallet cache collision).
- [x] Driver-note dictation and local photo/audio draft previews; permissions requested only on taps, recording capped at 60 seconds, files checked, cleanup applied and credential artifacts removed client/server without stripping genuine links.
- [ ] Private attachment delivery to driver — blocked by no dedicated private attachment bucket/association/policies and no isolated test backend. Drafts are explicitly labeled; submission is blocked with drafts rather than silently dropping them.
- [x] Verification: 21 unit tests passed (0 failures, 34 assertions); booking-change lint and formatting clean. Preview harness typecheck/build OK at 2026-10-27 00:58:41 UTC. Full-project lint still has seven pre-existing account-page errors and 15 warnings; this task did not rewrite account behavior.
- [x] Isolated real-control browser checks (not authenticated end-to-end): photo draft rendered, simulated microphone created playable local audio, test-only 125 coins plus mock ₹50 promo changed ₹400 to ₹225; mobile 384px sheet has no horizontal overflow and no page errors. Mock balances/promos were confined to the browser test, not added to app data.
- [ ] Authenticated booking/real offers and redemption readback, real-device dictation/recording and driver receipt — no available identified authenticated account; own-account mint failed. Sign in in the preview to enable account-specific checks. No arbitrary customer selected, no new ride, wallet write, production migration, storage change or publish/deploy performed.

## Preview build repair — source only

- [x] Narrow the optional driver-offer schema locally; other failures remain visible.
- [x] Ride alert matching (2026-10-31): pop-up and push go only to online, verified, same-zone drivers with the requested vehicle type; a live sequential offer stays exclusive; missing dispatch table falls back to matched drivers. Removed the missing-table realtime binding that the service rejects. 33 tests pass. Not yet exercised signed in as a driver.
- [ ] Driver vehicle types: driver_profiles.vehicle_type is empty for all drivers and some verification records hold a registration number instead of a vehicle type — those drivers see a 'Vehicle type not set' notice and get no pop-ups until corrected.
- [x] Preview harness reported build OK at 2026-10-22 08:22:34 UTC; 8 regression tests passed across driver offers and rebooking. No production migrations, records or deployments.
- Remaining pilot issues are not certified by this build fix; live dispatch remains blocked by the unapplied dispatch schema, and authenticated push delivery was not exercised.

## Home, repeat booking and proof improvements

- [x] Keep the top active-rides widget and remove redundant lower history.
- [x] Fast in-app handoff to full-screen searching/tracking after confirmation.
- [x] Completed-trip delivery proof with private, short-lived photo access.
- [x] Reliable owner-scoped Book Again pickup/drop/vehicle prefill; existing ride prefill verified signed in.
- [x] Reduce unnecessary history refreshes, GPS-driven renders and navigation reloads; targeted lint and three regression tests pass, preview builds.
- [ ] New-booking confirmation and completed-proof photo verification — permission onboarding intermittently blocks browser interaction; no new live ride dispatched during these checks.

## Dedicated booking and ride history

- [x] Full-screen interactive pickup search and live tracking with real booking updates.
- [x] Sixty-second recovery with safe fare boost and same-booking vehicle change.
- [x] Compact segmented ride history with detailed actions preserved.
- [x] Preview build checks and lint; desktop/mobile signed-out access checks.
- [ ] Authenticated live booking, recovery and ride-history verification — blocked until a customer account is identified or signed in.

## Batch 1 — Auth + role-specific profiles (done)

- [x] Shared sign-out for all roles (`src/lib/session.ts`)
- [x] Admin logout in admin console header + admin profile card
- [x] Role-aware Account page (no GST/saved addresses for admin or driver mode)
- [x] Driver profile: driver photo, POC name/phone/photo, vehicle number/type, KYC docs + status

## Batch 2 — Cancellation + payment-failure semantics (done)

- [x] `bookings.cancelled_by` + `cancellation_category`, backfilled, trusted-write protected
- [x] cancel / admin-cancel / auto-expire record who closed the trip and why
- [x] Shared wording (`cancellationSummary`) in customer rides, trip details, driver history, admin records
- [x] Failed payment never reads as cancelled; same booking switches to cash

## Batch 3 — Location reliability (done)

- [x] `src/lib/geolocation.ts`: permission state check, distinct denied/blocked/insecure/timeout copy, retry
- [x] "Use my location" requested from the tap, honest failure text, manual pin fallback preserved
- [x] No bare `lat, lng` presented as an address (`src/lib/address.ts`)

## Batch 4 — Booking flow (done)

- [x] Review → Book is one tap (goods restrictions kept as informational link)
- [x] Edit pickup / drop on the map directly from Review booking
- [x] Vehicle specifications shown on Review booking

## Batch 5 — Vehicle specifications (done)

- [x] `vehicle_types.length_ft/width_ft/height_ft/payload_kg/spec_notes` (admin-only save RPC)
- [x] Admin vehicle form fields; payload + load size shown on every vehicle card, bike delivery included

## Batch 6 — Driver job addresses (done)

- [x] Readable address first, exact pin as secondary text, navigation still uses stored coordinates

## Batch 8 — Share trip + safety (done)

- [x] `booking_share_links` + token RPCs; public `/trip/$token` page (no phones, codes or fare breakdown)
- [x] Native share / WhatsApp / copy; Emergency 112 kept prominent on active trips

## Batch 9 — Phone validation (partly done)

- [x] Strict 10-digit Indian mobile (`^[6-9]\d{9}$`) on client and enforced by a database trigger
- [x] Mandatory signup OTP flow built and enforced (no account without a verified code); delivery still needs an SMS provider — no fake or universal code is ever accepted

## Still blocked on external providers

- Signup OTP delivery: SMS provider not connected
- Pickup-area photo / traffic-aware geocoding: Google key rejects this preview's address
- Razorpay live webhook confirmation: provider webhook secret required

## Batch 5–7 completion (this turn)

- [x] Sign-up now requires a real SMS one-time code before the account is created; if SMS sending is not switched on, the person is told plainly and no account is created (no fake/universal code).
- [x] Customer → driver onboarding card on Account: records the application, then documents, then team approval unlocks driver mode (no role change from the browser).
- [x] Driver approach card on active customer trips: driver name, vehicle, call button, readable pickup address, pickup map thumbnail with a neutral placeholder when real imagery is unavailable.

## Batch 3 completion (location / GPS / address / map edit)

- [x] Customer "Use my location" on both pickup and drop rows, tapped from the plain page (never from inside an open sheet, which is what caused "this site can't ask for your permission"). Real device fix only, reverse-geocoded to a readable address.
- [x] Every failure state handled honestly: blocked permission, unsupported device, insecure connection, no GPS fix, timeout — each with what the person can change. Any failure drops straight into the manual map-pin fallback instead of a dead end.
- [x] Map-pin "current location" button now uses the same shared helper and honest messaging; the pin stays the manual fallback.
- [x] Driver live location: single watcher (no duplicate watchers/subscriptions), at most one write per 10 s, exponential retry backoff up to 60 s, no pointless retry after a blocked permission, clean teardown, stale-fix detection.
- [x] New driver "Live location" status card with honest on / getting / out-of-date / not-shared states and a Retry action.
- [x] Driver job addresses stay human-readable (coordinates secondary, navigation still uses exact coordinates).
- [x] Review Booking already had Edit actions for pickup and drop; verified working.
- Platform limitation: MiniPort cannot override an Android or browser permission block; it can only detect it and tell the person exactly which setting to change.

## WhatsApp AI dispatch assistant (this turn)

- [x] Inbound Twilio WhatsApp webhook at `/api/public/whatsapp/webhook` — signature-verified, stores every message once (provider message id is unique), so Twilio retries never duplicate work.
- [x] Sender is identified only by the verified mobile number on their MiniPort account; role comes from the database (customer / driver / ops). Unknown numbers are told to sign up and nothing is created.
- [x] Customer messages (English / Hindi / Hinglish, plus shared WhatsApp locations) become a booking DRAFT with pickup, drop, real coordinates, date/time, material, quantity, weight, dimensions, vehicle and notes. Missing pickup/drop is asked for, never guessed.
- [x] Real booking is created only after the customer replies CONFIRM; fare is recomputed from the vehicle catalogue and distance from road routing — never from the message. Cash on delivery, status pending, normal driver matching.
- [x] Driver messages create tasks for that driver only; JOBS and TASKS give live answers from their own data.
- [x] Ops messages create ops tasks; TODAY gives a trip summary. Driver assignment, fares and payouts stay in the console — WhatsApp can never change a role, assign a driver or move money.
- [x] `/tasks` page for drivers and ops, with start / mark done through a permission-checked server action.
- Needs credentials before it can send or receive: Twilio account SID, auth token and the WhatsApp sender number.

## Ride lifecycle load simulation

- [x] Offline 10,000-user simulation (`bun run simulate:rides`) + tests/ride-lifecycle-simulation.test.js — 40/40 tests pass, 0 rule violations.
- [ ] Real backend load test — blocked: needs a separate test database (preview and live share one backend).

## Critical security findings (15–16 Dec 2026)

- [x] All 8 critical findings fixed and marked: wallet credit/discount/payout invention, wallet deduction from other customers, first-admin claim, WhatsApp number mix-up.
- [x] Also closed: customers/drivers editing a booking's amount to pay.
- [ ] Re-run the deep security review to confirm, and decide on the 9 remaining warnings (OTP guessing, stale-booking closure, push-token takeover, role lookups, phone-number lookup, task statuses).
- [ ] Not exercised with real signed-in accounts (shared live backend): wallet payment on a booking, driver withdrawal request.
- [ ] Pre-existing, unchanged: the admin "settle daily incentives" routine cannot credit driver wallets (it runs with the admin's own permissions); needs a server-owned version before incentives are used.

## Separate team sign-in — 19 December 2026

- [x] Team numbers refused on customer/driver OTP and password sign-in; employees sign in at the admin sign-in.

- [ ] Real signed-in check with an admin password on the customer sign-in, and an employee sign-in, wait for a safe test account; team storage is now installed.

## Approved safe Team Access and HR installation — 21 December 2026

- [x] Build and isolate-test staff access, expiry/revocation, atomic seat limits and HR ownership.
- [x] Install reviewed Team Access and HR only; leave bookings, finance, support and legal access unchanged.
- [x] Verify installed schema, permissions and isolated preview screens; no synthetic live staff/HR records. Real accounts/email checks documented as unverified.
