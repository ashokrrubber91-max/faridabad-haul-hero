# MiniPort roadmap

## Legal, GST, input validation and launch-readiness follow-up — PR #16 (4 December 2026)

- [x] Replace the customer-facing unverified GST tax invoice with a payment receipt. The UI and receipt builder require a confirmed paid booking; the receipt contains no calculated GST, CGST/SGST, SAC or supplier GST claims.
- [x] Add Admin → Business & Tax editor for business identity, GSTIN, registered address, state code, SAC, rate and fare inclusion. GSTIN format/checksum and state-code consistency are validated in the client and review-only SQL. Tax enablement stays disabled until the independently verified owner records CA confirmation.
- [x] Add owner-only bank fields. A change creates an audited pending request; it never overwrites the active settlement account. Every request requires out-of-band bank-proof review.
- [x] Add Terms and Privacy draft editors, owner-only publishing, public read-only routes and static-page fallback. Publishing changed text updates its policy version automatically so consent checks ask users to accept the currently published version.
- [x] Consent lookup errors fail closed and show retry; consent query refreshes periodically so a published policy version is picked up without assuming acceptance.
- [x] Reuse shared Unicode name, Indian mobile and Indian vehicle-number schemas in signup, KYC, driver profile, admin account creation and booking stop contacts; server OTP/admin/booking validators repeat the rules.
- [x] Add read-only legacy-row reports and NOT VALID constraints in .lovable/post-pilot/input-limits.sql; add owner/tax/legal storage SQL in .lovable/post-pilot/tax-profile.sql.
- [ ] Do not apply either SQL file during the pilot. Apply only after review, owner approval and pilot closure; run the legacy-row reports first and do not validate constraints until violations are resolved.
- [ ] Independently verify the legal business identity and owner UUID; obtain CA confirmation for SAC, GST scheme/rate, fare treatment and place-of-supply rules. Do not enable tax invoices before this is complete.
- [ ] Confirm legal text, grievance contact, refund/cancellation wording, retention periods and production processors before owner publication.
- [ ] Run the complete GitHub CI checks and read-only launch audit. No live database, deployment, DNS, payment, fare, OTP or dispatch changes are included in this branch.


## Live database verification status — 5 December 2026

The repository's `supabase/config.toml` identifies the MiniPort project as `dpxaelivsmszrneyitoy`. The currently connected Supabase account exposes only `tecubkfkeyllqxwpbvto` and denies access to the configured project. Therefore the historical “live” observations below (including the earlier `pg_cron`, dispatch table and function findings) have **not** been re-verified for the actual configured project on 5 December. Treat them as historical notes, not current launch evidence. No live database changes were made. Do not apply any dispatch or legal migration until the correct project is accessible and its schema is checked.

## Monitoring follow-up — source/preview only (9 November 2026)

- [x] Restore driver sender/receiver calling from participant-scoped pickup/drop stop records, including single-stop trips; keep intermediate-stop verification and historical note contacts working. Endpoint records are excluded from stop OTP/completion checks.
- [ ] Source regression: `20261107180000_nearest_first_dispatch_windows.sql` replaces `accept_booking` without the active 20-second offer gate, current approved-vehicle recheck, per-driver serialization or OTP stripping. Corrective migration `20261205110000_restore_dispatch_acceptance_guards.sql` is now drafted in this PR; it is not applied. See `docs/dispatch-acceptance-staging-test.md`. Live deployed function/schema remain unverified until the configured Supabase project is accessible.
- [x] Reproduced missing single-stop sender before editing and reran the same check successfully afterward. Full unit suite: 64 passed, 0 failed, including 7 contact tests; full lint: 0 errors, 17 warnings. Preview harness reports build OK. No database writes/migrations/deployments or manual typecheck/build commands.
- [ ] Authenticated real-trip call-button verification — own-account session mint failed (no matching auth user); needs a signed-in preview driver with an existing safe active trip. No arbitrary account or live booking created.

## Driver feed + migration safety (9 November 2026)

- [x] `get_open_driver_bookings` was defined in a repo migration but never applied, so the fail-closed driver feed would have shown no rides. Applied a nearest-first version live (OTP/phone stripped, zone, passes, distance window). Verified in a rolled-back transaction: near driver sees a new ride at once, far driver after 60s, no customer phone in the payload.
- [x] Removed the "duplicate trigger" drops from `20261107180000_repair_dispatch_...`: the live database has no duplicates and those drops would stop completion coins and SMS.
- [ ] Historical 9 November finding: that repair migration referenced PostGIS (`location_geog`, `ST_Distance`) and `booking_dispatch_offers`, which were reported absent at that time. This was not re-verified on the configured project on 5 December; do not treat the old live-schema statement as current.
- [ ] Of the 20261107* and 20261012134500 migrations only the dispatch-window and feed functions were applied (directly). Review the rest before applying.

## Nearest-first dispatch (7 November 2026)

- [x] Source migration defines distance windows: 3 km (0-20s), 6 km (20-40s), 10 km (40-60s), then distance-unrestricted. The same migration replaces `accept_booking` with a distance-window-only acceptance path and drops the earlier exclusive-offer, vehicle recheck and OTP-stripping guards. The corrective source migration `20261205110000_restore_dispatch_acceptance_guards.sql` restores those checks while preserving the distance helper. Live deployment status is unverified.
- [x] Push alerts go to the 15 nearest eligible drivers (`nearest_dispatch_drivers`, service role only) instead of an arbitrary first 500; falls back to zone/vehicle matching when no driver has a fresh location.
- [ ] Historical 7 November note: a rolled-back live transaction was reported to verify distance-window cases and simulated concurrent accepts. This evidence is not a substitute for true two-session Postgres concurrency tests and has not been re-run on the configured project.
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


## CI verification — 4 December 2026 (branch head dae6802)

- TypeScript typecheck: PASS.
- Unit tests: PASS — 78 tests, 0 failures, 168 assertions.
- ESLint: PASS — warning count remains within the workflow threshold.
- Production build: PASS.
- Dependency audit: BLOCKED — 3 existing transitive dependency advisories remain: cross-spawn (1 critical, 1 high) and ws (1 high). No dependency overrides or lockfile changes were made because this work was scoped to no package additions and the lockfile must be regenerated/tested safely.
- Live Supabase migration: NOT APPLIED.
- Authenticated customer/driver/admin UI walkthrough and read-only database security audit: NOT RUN; no dedicated test account was available in this GitHub-only session.
