export type InvoiceBooking = {
  id: string;
  status: string;
  created_at: string;
  pickup_address: string;
  drop_address: string;
  vehicle_type: string;
  distance_km: number | string;
  fare: number | string;
  coupon_discount?: number | string | null;
  coins_redeemed?: number | string | null;
  payment_method?: string | null;
  payment_status?: string | null;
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

/** Neutral receipt only. Tax invoices require a verified business tax profile. */
export function buildPaymentReceiptHtml(
  b: InvoiceBooking,
  party: InvoiceParty,
  vehicleName: string,
): string {
  if (b.status !== "completed" || b.payment_status !== "paid") {
    throw new Error("A payment receipt is available only for completed, paid bookings");
  }
  const total = Number(b.final_fare) || Number(b.fare) || 0;
  const paymentMethod =
    b.payment_method === "cod"
      ? "Cash on delivery"
      : b.payment_method
        ? b.payment_method.toUpperCase()
        : "Not recorded";
  const reference = b.id.slice(0, 8).toUpperCase();

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>Payment Receipt ${reference}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1917;margin:0;padding:32px;max-width:760px}
  h1{font-size:22px;letter-spacing:.06em;text-transform:uppercase;margin:0;color:#ea580c}
  .muted{color:#78716c;font-size:12px}
  .panel{border:1px solid #e7e5e4;border-radius:8px;padding:14px;margin-top:18px}
  .row{display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-bottom:1px solid #e7e5e4;font-size:14px}
  .row:last-child{border:0}
  .total{font-size:20px;font-weight:700}
</style></head>
<body>
  <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start">
    <div><h1>MiniPort</h1><p class="muted">Payment receipt</p></div>
    <div style="text-align:right"><strong>PAYMENT RECEIPT</strong><p class="muted">Receipt reference: ${reference}<br/>Date: ${new Date(b.created_at).toLocaleDateString("en-IN")}</p></div>
  </div>
  <section class="panel">
    <p class="muted">Customer</p>
    <strong>${escapeHtml(party.businessName || party.name)}</strong>
    <p class="muted">${escapeHtml(party.phone)}</p>
  </section>
  <section class="panel">
    <p class="muted">Trip details</p>
    <p>${escapeHtml(b.pickup_address)}<br/>↓ ${escapeHtml(b.drop_address)}</p>
    <p class="muted">${escapeHtml(vehicleName)} · ${Number(b.distance_km).toFixed(1)} km</p>
  </section>
  <section class="panel">
    <div class="row"><span>Booking reference</span><strong>${reference}</strong></div>
    <div class="row"><span>Payment method</span><strong>${escapeHtml(paymentMethod)}</strong></div>
    <div class="row total"><span>Amount paid</span><span>₹ ${total.toFixed(2)}</span></div>
  </section>
  <p class="muted" style="margin-top:20px">This is a payment receipt, not a GST tax invoice.</p>
  <script>window.onload = function () { window.print(); };</script>
</body></html>`;
}

export function openInvoice(html: string): boolean {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  return true;
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}
