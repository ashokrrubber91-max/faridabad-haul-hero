# Production-readiness finish (excluding OTP, Maps, Payments, Domain, Hosting)

## What is already in place (checked today)

- Every database table already has row-level security switched on.
- Wallet top-ups and withdrawals already refuse amounts of zero or less; the vehicle number length on the driver profile is already limited.
- robots.txt exists and blocks the private pages; the install manifest and the theme colour (#F97316) are already set.
- Wallet, Orders and the driver feed already have some loading skeletons; Wallet and Driver rides already have some empty screens.
- No sitemap.xml exists yet.
- 6 existing accounts have phone numbers that don't match the strict 10-digit format.

## 1. Input limits (forms + database)

- Shared validation rules for: name (1–80 characters), 10-digit Indian mobile (digits only, starts 6–9), vehicle number (Indian plate format, e.g. HR51AB1234), IFSC, UPI ID, wallet amounts (> 0, with an upper limit).
- Apply them to the profile, driver KYC, bank/payout, saved-address contact, top-up and withdraw forms, with a clear message under each field.
- Matching database rules for the same fields. The phone rule is added so that it applies to new and edited rows only, leaving the 6 old numbers untouched until they are corrected.

## 2. Security review

- Go through every table's access rules and confirm that customers and drivers can read and change only their own records, with admins handled separately. Tighten only the rules that are actually too loose.
- Trim and clean free-text input (notes, names, support messages, chat) before saving, and confirm that nothing renders user text as raw HTML. The one raw-HTML spot is the chart styling, which takes no user text.
- Run the security scan and the database linter, and fix what they report.

## 3. Search and install polish

- Add sitemap.xml with the public pages only (home, sign-in, terms, privacy), and point robots.txt at it.
- Check titles, descriptions and share tags on the public pages; leave private pages hidden from search.
- Fix the console warnings, type errors and lint errors that show up.

## 4. Loading, errors and empty screens

- Skeletons in place of spinners on Orders, Wallet, Ride history and the driver's ride list.
- One shared helper that turns failed requests into short, friendly toasts (no raw server text).
- Empty screens with a clear next step: "No rides yet — Book a ride", "No transactions yet".

## Technical details

- New `src/lib/validation.ts` with zod schemas, reused by forms and server functions.
- Database rules use `CHECK ... NOT VALID` for profiles.phone; the other columns had zero violations and can be validated immediately. All changes are additive migrations.
- Error toasts go through `toastError(err)` in `src/lib/errors.ts`.
- Sitemap: static `public/sitemap.xml` based on https://faridabad-haul-hero.lovable.app.
- Checks: typecheck, full lint, `bun test tests`, build, a browser pass over the empty and loading states, and the security scan.

## Pilot note

The preview and the live app share one database, and the saved pilot rule says no database changes during physical testing. The database rules in step 1 and any access-rule fixes in step 2 wait for your go-ahead. Everything else is preview/source only.
