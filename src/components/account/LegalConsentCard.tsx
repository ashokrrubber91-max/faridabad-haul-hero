import { FileText, ReceiptText, ShieldCheck } from "lucide-react";

/**
 * Persistent legal-document links for both customer and driver account modes.
 * Draft policies are not presented for formal acceptance.
 */
export function LegalConsentCard(_props: { userId: string }) {
  return (
    <section className="surface-card space-y-3 border-primary/30 p-5">
      <h2 className="flex items-center gap-2 font-display text-xl tracking-wide text-secondary">
        <FileText className="h-4 w-4 text-primary" /> Legal documents &amp; billing
      </h2>
      <p className="text-sm text-muted-foreground">
        Review MiniPort&apos;s Terms, Privacy Policy and billing information. The policy pages are
        marked as drafts and are not yet presented for formal acceptance.
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href="/legal/terms"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          <FileText className="h-4 w-4" /> Terms &amp; Conditions
        </a>
        <a
          href="/legal/privacy"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          <ShieldCheck className="h-4 w-4" /> Privacy Policy
        </a>
        <a
          href="/gst.html"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
        >
          <ReceiptText className="h-4 w-4" /> GST &amp; Billing
        </a>
      </div>
      <p className="text-xs text-muted-foreground">
        GST status: payment receipts only. GST tax invoices remain disabled until the business tax
        profile and tax treatment are verified and approved.
      </p>
    </section>
  );
}
