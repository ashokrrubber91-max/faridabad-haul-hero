<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- Keep customer live ride search/tracking in the dedicated searching route; use the existing owner-scoped booking and live-location data to avoid duplicate booking state.
- Same-booking vehicle recovery uses the restricted database RPC, never a direct client vehicle/fare update, to preserve financial integrity.
- Ride-history cards open the shared trip dialog with optional page-owned actions so invoice, rating and tracking workflows remain available.
- Repeat bookings use validated router search and owner-scoped reads; missing historic coordinates are geocoded instead of replaced with a default pickup pin.
- Delivery proof is fetched on demand from private storage with short-lived signed URLs, keeping evidence out of initial history requests.
- Ride alerts (driver pop-up and push) share one pure matcher: online, KYC-approved, same zone, same catalogue vehicle type; a live sequential-dispatch offer stays exclusive, and only a missing dispatch table falls back to matched drivers. Realtime channels bind only published tables, because one missing table rejects the whole channel.
- Booking offers and review share one parent-owned discount state and one typed wallet-balances query so cash and coins cannot collide in the query cache.
- Keep co-loading planning separate from assignment and financial writes; never enable pooled acceptance before atomic backend run/capacity/payment safeguards exist.
- Goods-photo/audio drafts remain local until a dedicated private booking-attachment capability is installed; never repurpose KYC or delivery-proof storage, silently discard drafts, or embed media URLs in notes.
- Account sync treats a profile-read failure as non-fatal once roles load, and the driver feed falls back to the RLS-guarded bookings read when the open-jobs RPC is absent, so profile or schema gaps never block the job feed.

- The ride-lifecycle load simulation (scripts/ride-lifecycle-sim.ts) is offline and in-memory, mirroring the sequential-dispatch SQL rules and reusing the shared matcher, because the preview and live app share one backend and load tests must never write real bookings.

- The full-flow integration runner (scripts/full-flow-test.ts, `bun run test:full-flow`) is in-memory like the ride simulation, because the preview and live app share one backend; it must never seed accounts, approve KYC or write bookings.

- Voice booking parses speech on-device with a deterministic parser (src/lib/voice-booking.ts) and books only through the normal createBooking mutation after a cancellable countdown, so it costs no AI credits and never bypasses server pricing, payment or dispatch.
- Driver sender/receiver calls use participant-scoped pickup/drop stop contacts with a historical-note fallback; only intermediate stops enter the stop-verification workflow, so endpoint contacts cannot block completion.

- Admin auth is isolated: `/admin` runs `ssr:false` + `beforeLoad` server role check (getAdminSetupState) and redirects to `/admin/login`; admin screens link to no customer/driver page and admin logout goes to `/admin/login`. Why: separate staff entry point, no cached-role trust.
- Form input rules live in `src/lib/validation.ts` and failed-request toasts go through `toastError` in `src/lib/errors.ts`; matching DB checks wait in `.lovable/post-pilot/input-limits.sql` until the pilot ends. Why: one rule set, no raw server errors, shared live DB.
- Payment receipts are issued only for completed bookings with confirmed `payment_status = paid`; receipt HTML is neutral and must not calculate or claim GST until a verified, CA-confirmed tax profile and compliant server-issued invoice flow exist.
- Legal document editing must be draft-first. Only the independently verified owner may publish Terms or Privacy; published policy versions must be server-generated and consent must be checked against those current versions.
- Settlement bank changes must remain pending requests and require out-of-band proof review. Never let ordinary admins, customers, drivers or public APIs overwrite the active business settlement account.
- GST and owner/legal storage SQL remains under `.lovable/post-pilot/` until the Faridabad pilot ends. Never apply it to the shared live pilot database without explicit owner approval and preflight review.
- Use the shared `personNameSchema`, `indianMobileSchema`, `vehicleNumberSchema` and `gstinSchema` for new forms and repeat validation in server functions. Normalize Indian vehicle plates to uppercase and support BH series.
- A customer document is a payment receipt unless a verified tax profile exists: `src/lib/invoice.ts` gates its tax-invoice builder on `canIssueTaxInvoice(TAX_PROFILE)`, and `TAX_PROFILE` stays null until the post-pilot tax-profile migration is approved. Why: the business is not registered for tax invoicing, so the app must never issue a document implying GST.
- Booking sender/receiver contacts are validated by `bookingPlaceSchema` in `src/lib/booking-input.ts`, which reuses the shared name and mobile rules. Why: the same check runs in the form and in the server validator, so a tampered client cannot store an unreachable number.

- Use the shared backend-availability classifier for optional not-yet-installed capabilities; permission and network errors must remain errors, so source-only pilot screens cannot pretend a missing service works.

- Use `billing-settings.ts` for pilot draft validation; block tax activation/bank writes to keep sample facts out of shared records.
- Billing/support browser checks intercept all data/server requests; never create sessions or reach the shared live backend.

- Optional pickup-contact SMS enum typing is bounded to `pickup-sms-client.ts`; missing live enum capability must remain an error rather than repurposing customer/driver SMS categories, because existing delivery semantics must be preserved.

- Booking shortcuts use `pickupContactError` and MapPinConfirm; voice returns false to pause countdown until sender confirmation, avoiding late validation failures.

- Wallet balances, `wallet_deducted_amount` and `final_payable_amount` are written only by database routines (no client insert/update policy or grant on `wallet_accounts`); money routines bind the acting user to `auth.uid()`. Why: caller-chosen balances or payable amounts become free rides and unearned payouts.
- There is no self-service admin bootstrap; admin roles come only from an existing admin. WhatsApp senders map to accounts only via `indianMobileFromWhatsApp` (full +91 number), never a trailing-digits match. Why: both were account-takeover paths.
