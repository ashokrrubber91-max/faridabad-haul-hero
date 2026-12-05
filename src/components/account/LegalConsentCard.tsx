import { FileText, ReceiptText, ShieldCheck } from "lucide-react";

/**
 * Persistent in-app document links. The legal pages are intentionally marked
 * as drafts until the owner supplies verified business/contact details and
 * obtains legal review. Do not collect new policy acceptance for draft text.
 */
export function LegalConsentCard(_props: { userId: string }) {
  return (
    <section className="surface-card space-y-3 border-primary/30 p-5">
      <h2 className="flex items-center gap-2 font-display text-xl tracking-wide text-secondary">
        <FileText className="h-4 w-4 text-primary" /> Legal documents &amp; billing
      </h2>
      <p className="text-sm text-muted-foreground">
        Review MiniPort&apos;s current policy drafts and billing status. The Terms and Privacy
        pages are marked as drafts and are not yet presented for formal acceptance.
      </p>
      <div className="flex flex-wrap gap-2">
        <a href="/terms.html" target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
          <FileText className="h-4 w-4" /> Terms &amp; Conditions
        </a>
        <a href="/privacy.html" target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
          <ShieldCheck className="h-4 w-4" /> Privacy Policy
        </a>
        <a href="/gst.html" target="_blank" rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
          <ReceiptText className="h-4 w-4" /> GST &amp; Billing
        </a>
      </div>
      <p className="text-xs text-muted-foreground">
        GST status: payment receipts only. A GST tax invoice will be enabled only after the
        business tax profile and tax treatment are verified and approved.
      </p>
    </section>
  );
}
