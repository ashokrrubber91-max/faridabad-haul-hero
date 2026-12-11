export type InvoiceBooking = {
  id: string;
  status: string;
  payment_status: string;
  created_at: string;
  pickup_address: string;
  drop_address: string;
  vehicle_type: string;
  distance_km: number | string;
  fare: number | string;
  coupon_discount?: number | string | null;
  coins_redeemed?: number | string | null;
  payment_method?: string | null;
  overtime_charge?: number | string | null;
  loading_overtime_minutes?: number | string | null;
  unloading_overtime_minutes?: number | string | null;
  final_fare?: number | string | null;
};

export type InvoiceParty = {
  name: string;
  phone: string;
  gstin?: string | null;
  businessName?: string | null;
  businessAddress?: string | null;
};

/**
 * A verified business tax profile. Nothing in the app can issue a tax invoice
 * until the owner supplies this data, a CA confirms the rate/SAC, and the
 * storage migration in .lovable/post-pilot/tax-profile.sql is approved and
 * applied. Until then the tax-invoice path below stays unreachable.
 */
export type TaxProfile = {
  legalName: string;
  gstin: string;
  registeredAddress: string;
  stateCode: string;
  sac: string;
  ratePercent: number;
  invoicePrefix: string;
  enabled: true;
};

/** No verified tax profile exists yet, so every document is a payment receipt. */
export const TAX_PROFILE: TaxProfile | null = null;

/** True only when a complete, verified and enabled tax profile is supplied. */
export function canIssueTaxInvoice(profile: TaxProfile | null = TAX_PROFILE): boolean {
  if (!profile || profile.enabled !== true) return false;
  const gstin = profile.gstin.trim().toUpperCase();
  const state = profile.stateCode.trim();
  if (!/^\d{2}$/.test(state)) return false;
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z0-9][A-Z0-9]$/.test(gstin)) return false;
  // The first two GSTIN digits are the registered state; they must agree with
  // the declared state code, otherwise the place of supply would be wrong.
  if (gstin.slice(0, 2) !== state) return false;
  if (!profile.legalName.trim()) return false;
  if (!profile.registeredAddress.trim()) return false;
  if (!/^\d{6}$/.test(profile.sac.trim())) return false;
  if (!(profile.ratePercent > 0 && profile.ratePercent <= 28)) return false;
  return Boolean(profile.invoicePrefix.trim());
}

export function receiptNumber(bookingId: string, createdAt: string): string {
  const d = new Date(createdAt);
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `MP-R/${ym}/${bookingId.slice(0, 8).toUpperCase()}`;
}

export function invoiceNumber(bookingId: string, createdAt: string, prefix = "MP"): string {
  const d = new Date(createdAt);
  const ym = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${prefix.trim() || "MP"}/${ym}/${bookingId.slice(0, 8).toUpperCase()}`;
}

/**
 * Splits a tax-inclusive total into taxable value and two equal halves (CGST
 * and SGST). Worked in paise so the three printed lines always add up to the
 * total exactly; any rounding paisa stays in the taxable value.
 */
export function taxBreakdown(
  total: number,
  ratePercent: number,
): { taxable: number; cgst: number; sgst: number; gst: number } {
  const totalPaise = Math.round(total * 100);
  const rate = ratePercent / 100;
  const halfPaise = Math.round((totalPaise * rate) / (1 + rate) / 2);
  return {
    taxable: (totalPaise - 2 * halfPaise) / 100,
    cgst: halfPaise / 100,
    sgst: halfPaise / 100,
    gst: (2 * halfPaise) / 100,
  };
}

/**
 * What the customer actually paid, with no tax columns. Amounts are taken
 * straight from the booking; nothing here is recomputed into tax components.
 */
function fareRows(b: InvoiceBooking, pendingCash: boolean): Array<[string, string]> {
  const total = Number(b.final_fare) || Number(b.fare) || 0;
  const discount = (Number(b.coupon_discount) || 0) + (Number(b.coins_redeemed) || 0);
  const overtime = Number(b.overtime_charge) || 0;
  const overtimeMins =
    (Number(b.loading_overtime_minutes) || 0) + (Number(b.unloading_overtime_minutes) || 0);
  const rows: Array<[string, string]> = [];
  if (overtime > 0)
    rows.push([
      `Waiting charge (${overtimeMins} min beyond free loading/unloading time)`,
      `\u20b9 ${overtime.toFixed(2)}`,
    ]);
  if (discount > 0) rows.push(["Discounts applied", `\u2212 \u20b9 ${discount.toFixed(2)}`]);
  rows.push([pendingCash ? "Trip amount" : "Amount paid", `\u20b9 ${total.toFixed(2)}`]);
  return rows;
}

/** Completed paid rides and completed cash rides with payment still pending may have a document. */
export function canDownloadBookingDocument(
  b: Pick<InvoiceBooking, "status" | "payment_status" | "payment_method">,
): boolean {
  return (
    b.status === "completed" &&
    (b.payment_status === "paid" || (b.payment_method === "cod" && b.payment_status === "pending"))
  );
}

/**
 * Printable payment receipt. Deliberately carries no GST rate, no CGST/SGST
 * split, no SAC code and no supplier GSTIN — the business is not registered
 * for tax invoicing yet, so the app must never imply otherwise.
 */
export function buildReceiptHtml(
  b: InvoiceBooking,
  party: InvoiceParty,
  vehicleName: string,
): string {
  if (b.status !== "completed" || b.payment_status !== "paid") {
    throw new Error("A payment receipt is available only for completed, paid bookings");
  }
  return receiptDocumentHtml(b, party, vehicleName, false);
}

/**
 * A completed cash trip can have a document even before cash collection is
 * confirmed. It is deliberately a trip receipt, never proof of payment.
 */
export function buildTripReceiptHtml(
  b: InvoiceBooking,
  party: InvoiceParty,
  vehicleName: string,
): string {
  if (b.status !== "completed" || b.payment_method !== "cod" || b.payment_status !== "pending") {
    throw new Error("A trip receipt is available only for completed cash bookings pending payment");
  }
  return receiptDocumentHtml(b, party, vehicleName, true);
}

function receiptDocumentHtml(
  b: InvoiceBooking,
  party: InvoiceParty,
  vehicleName: string,
  pendingCash: boolean,
): string {
  const total = Number(b.final_fare) || Number(b.fare) || 0;
  const rows = fareRows(b, pendingCash);
  const title = pendingCash ? "Trip Receipt" : "Payment Receipt";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>${title} ${receiptNumber(b.id, b.created_at)}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917;margin:0;padding:32px;max-width:800px}
  h1{font-size:22px;letter-spacing:.06em;text-transform:uppercase;margin:0;color:#ea580c}
  .muted{color:#78716c;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-top:18px;font-size:13px}
  th,td{text-align:left;padding:8px;border-bottom:1px solid #e7e5e4}
  th{background:#fafaf9;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#78716c}
  .right{text-align:right}
  .total{font-size:18px;font-weight:700}
  .grid{display:flex;gap:24px;flex-wrap:wrap;margin-top:20px}
  .grid > div{flex:1;min-width:220px}
  .box{border:1px solid #e7e5e4;border-radius:8px;padding:12px;font-size:13px}
</style></head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px">
    <div>
      <h1>MiniPort Logistics</h1>
      <p class="muted">Mini-truck goods transport &middot; Faridabad, Haryana</p>
    </div>
    <div class="right">
      <p style="margin:0;font-weight:700">${title.toUpperCase()}</p>
      <p class="muted" style="margin:2px 0">No. ${receiptNumber(b.id, b.created_at)}<br/>Date ${new Date(b.created_at).toLocaleDateString("en-IN")}</p>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <p class="muted" style="margin:0 0 4px">${pendingCash ? "Customer" : "Received from"}</p>
      <p style="margin:0;font-weight:600">${escapeHtml(party.name || "Customer")}</p>
      <p class="muted" style="margin:2px 0">${escapeHtml(party.phone)}</p>
    </div>
    <div class="box">
      <p class="muted" style="margin:0 0 4px">Trip</p>
      <p style="margin:0">${escapeHtml(b.pickup_address)}</p>
      <p class="muted" style="margin:2px 0">&darr; ${escapeHtml(b.drop_address)}</p>
      <p class="muted" style="margin:2px 0">${escapeHtml(vehicleName)} &middot; ${Number(b.distance_km).toFixed(1)} km &middot; ${paymentLabel(b.payment_method)}</p>
    </div>
  </div>

  <table>
    <thead><tr><th>Description</th><th class="right">Amount</th></tr></thead>
    <tbody>
      ${rows.map(([k, v]) => `<tr><td>${k}</td><td class="right">${v}</td></tr>`).join("")}
      <tr><td class="total">${pendingCash ? "Total payable" : "Total paid"}</td><td class="right total">\u20b9 ${total.toFixed(2)}</td></tr>
    </tbody>
  </table>

  <p class="muted" style="margin-top:20px">
    ${pendingCash ? "Cash payment is still pending confirmation. This trip receipt is not proof of payment or a GST tax invoice." : "This is a payment receipt, not a GST tax invoice."}
    Trip reference ${b.id.slice(0, 8).toUpperCase()}. Computer-generated; no signature required.
  </p>
  <script>window.onload = function () { window.print(); };</script>
</body></html>`;
}

/**
 * Build a printable tax invoice (CGST/SGST split — Faridabad intra-state).
 * Unreachable today: it refuses to run without a verified tax profile, so the
 * app cannot issue a document it is not entitled to issue.
 */
export function buildInvoiceHtml(
  b: InvoiceBooking,
  party: InvoiceParty,
  vehicleName: string,
  profile: TaxProfile | null = TAX_PROFILE,
): string {
  if (b.status !== "completed" || b.payment_status !== "paid") {
    throw new Error("A tax invoice is available only for completed, paid bookings");
  }
  if (!canIssueTaxInvoice(profile)) {
    throw new Error(
      "A verified business tax profile is required before a tax invoice can be issued",
    );
  }
  const tax = profile as TaxProfile;
  const total = Number(b.final_fare) || Number(b.fare) || 0;
  const { taxable, cgst: half } = taxBreakdown(total, tax.ratePercent);
  const number = invoiceNumber(b.id, b.created_at, tax.invoicePrefix);
  const discount = (Number(b.coupon_discount) || 0) + (Number(b.coins_redeemed) || 0);
  const overtime = Number(b.overtime_charge) || 0;
  const overtimeMins =
    (Number(b.loading_overtime_minutes) || 0) + (Number(b.unloading_overtime_minutes) || 0);
  const rows: Array<[string, string]> = [
    ["Taxable value", `\u20b9 ${taxable.toFixed(2)}`],
    [`CGST @ ${(tax.ratePercent / 2).toFixed(2)}%`, `\u20b9 ${half.toFixed(2)}`],
    [`SGST @ ${(tax.ratePercent / 2).toFixed(2)}%`, `\u20b9 ${half.toFixed(2)}`],
  ];
  if (overtime > 0)
    rows.unshift([
      `Waiting charge (${overtimeMins} min beyond free loading/unloading time)`,
      `\u20b9 ${overtime.toFixed(2)}`,
    ]);
  if (discount > 0) rows.unshift(["Discounts applied", `\u2212 \u20b9 ${discount.toFixed(2)}`]);

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>Tax Invoice ${number}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917;margin:0;padding:32px;max-width:800px}
  h1{font-size:22px;letter-spacing:.06em;text-transform:uppercase;margin:0;color:#ea580c}
  .muted{color:#78716c;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-top:18px;font-size:13px}
  th,td{text-align:left;padding:8px;border-bottom:1px solid #e7e5e4}
  th{background:#fafaf9;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#78716c}
  .right{text-align:right}
  .total{font-size:18px;font-weight:700}
  .grid{display:flex;gap:24px;flex-wrap:wrap;margin-top:20px}
  .grid > div{flex:1;min-width:220px}
  .box{border:1px solid #e7e5e4;border-radius:8px;padding:12px;font-size:13px}
</style></head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px">
    <div>
      <h1>${escapeHtml(tax.legalName)}</h1>
      <p class="muted">${escapeHtml(tax.registeredAddress)}<br/>GSTIN ${escapeHtml(tax.gstin.trim().toUpperCase())} &middot; State code ${escapeHtml(tax.stateCode)} &middot; SAC ${escapeHtml(tax.sac)}</p>
    </div>
    <div class="right">
      <p style="margin:0;font-weight:700">TAX INVOICE</p>
      <p class="muted" style="margin:2px 0">No. ${number}<br/>Date ${new Date(b.created_at).toLocaleDateString("en-IN")}</p>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <p class="muted" style="margin:0 0 4px">Billed to</p>
      <p style="margin:0;font-weight:600">${escapeHtml(party.businessName || party.name)}</p>
      <p class="muted" style="margin:2px 0">${escapeHtml(party.phone)}</p>
      ${party.gstin ? `<p class="muted" style="margin:2px 0">GSTIN: ${escapeHtml(party.gstin)}</p>` : ""}
      ${party.businessAddress ? `<p class="muted" style="margin:2px 0">${escapeHtml(party.businessAddress)}</p>` : ""}
    </div>
    <div class="box">
      <p class="muted" style="margin:0 0 4px">Trip</p>
      <p style="margin:0">${escapeHtml(b.pickup_address)}</p>
      <p class="muted" style="margin:2px 0">&darr; ${escapeHtml(b.drop_address)}</p>
      <p class="muted" style="margin:2px 0">${escapeHtml(vehicleName)} &middot; ${Number(b.distance_km).toFixed(1)} km &middot; ${paymentLabel(b.payment_method)}</p>
    </div>
  </div>

  <table>
    <thead><tr><th>Description</th><th class="right">Amount</th></tr></thead>
    <tbody>
      ${rows.map(([k, v]) => `<tr><td>${k}</td><td class="right">${v}</td></tr>`).join("")}
      <tr><td class="total">Total payable</td><td class="right total">\u20b9 ${total.toFixed(2)}</td></tr>
    </tbody>
  </table>

  <p class="muted" style="margin-top:20px">
    GST is charged at ${tax.ratePercent}% under SAC ${escapeHtml(tax.sac)}. This is a
    computer-generated invoice. Trip reference ${b.id.slice(0, 8).toUpperCase()}.
  </p>
  <script>window.onload = function () { window.print(); };</script>
</body></html>`;
}

export type BookingDocument = {
  kind: "receipt" | "trip-receipt" | "tax-invoice";
  html: string;
};

/**
 * Paid rides receive a payment receipt (or verified tax invoice). A completed
 * cash ride with unconfirmed collection receives a clearly labelled trip receipt.
 */
export function buildBookingDocument(
  b: InvoiceBooking,
  party: InvoiceParty,
  vehicleName: string,
  profile: TaxProfile | null = TAX_PROFILE,
): BookingDocument {
  if (b.payment_method === "cod" && b.payment_status === "pending") {
    return { kind: "trip-receipt", html: buildTripReceiptHtml(b, party, vehicleName) };
  }
  if (canIssueTaxInvoice(profile)) {
    return { kind: "tax-invoice", html: buildInvoiceHtml(b, party, vehicleName, profile) };
  }
  return { kind: "receipt", html: buildReceiptHtml(b, party, vehicleName) };
}

export function openInvoice(html: string): boolean {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  return true;
}

function paymentLabel(method?: string | null): string {
  return method === "cod" ? "Cash" : method ? "Online" : "—";
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}
