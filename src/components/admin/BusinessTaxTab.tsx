import { Lock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Read-only owner panel. Saving is deliberately not wired: it needs the
 * business_tax_profile storage in .lovable/post-pilot/tax-profile.sql, which the
 * owner chose to apply only after the physical-testing pilot ends. The values
 * below stay empty because the app must never invent a legal name, GSTIN,
 * address, tax rate or bank account.
 */
const OWNER_TO_CONFIRM = "Owner to confirm";

const BUSINESS_FIELDS: Array<{ id: string; label: string; hint: string }> = [
  { id: "bt-legal-name", label: "Legal entity name", hint: "As printed on the GST certificate" },
  { id: "bt-gstin", label: "GSTIN", hint: "15 characters, e.g. 06ABCDE1234F1Z5" },
  {
    id: "bt-address",
    label: "Registered address",
    hint: "The address on the GST certificate",
  },
  { id: "bt-state", label: "State code", hint: "Two digits, e.g. 06 for Haryana" },
  { id: "bt-sac", label: "SAC code", hint: "Six digits, e.g. 996599" },
  { id: "bt-rate", label: "GST rate (%)", hint: "Confirmed by a chartered accountant" },
  { id: "bt-prefix", label: "Invoice number prefix", hint: "e.g. MP" },
];

const BANK_FIELDS: Array<{ id: string; label: string; hint: string }> = [
  { id: "bt-bank-name", label: "Bank name", hint: "e.g. State Bank of India" },
  { id: "bt-bank-account", label: "Bank account number", hint: "8–18 digits" },
  { id: "bt-bank-ifsc", label: "IFSC code", hint: "e.g. SBIN0001234" },
];

export function BusinessTaxTab() {
  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-secondary">
              This panel is read-only until the pilot ends
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Saving these details needs new storage in the shared database. The prepared plan is
              saved for review in <code>.lovable/post-pilot/tax-profile.sql</code> and will be
              applied only after the physical-testing pilot, once a chartered accountant confirms
              the SAC code, the GST rate and the inter-state rule, and the owner supplies the real
              legal name, GSTIN, registered address and bank account.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Until then, customers download a payment receipt only — never a tax invoice.
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-md border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg tracking-wide text-secondary">
            Business &amp; tax details
          </h3>
          <Badge variant="secondary">
            <ShieldCheck className="mr-1 h-3.5 w-3.5" /> Not saved anywhere yet
          </Badge>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {BUSINESS_FIELDS.map((f) => (
            <div key={f.id}>
              <Label htmlFor={f.id}>{f.label}</Label>
              <Input id={f.id} readOnly disabled placeholder={OWNER_TO_CONFIRM} />
              <p className="mt-1 text-xs text-muted-foreground">{f.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-md border p-4">
        <h3 className="font-display text-lg tracking-wide text-secondary">Payout bank details</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {BANK_FIELDS.map((f) => (
            <div key={f.id}>
              <Label htmlFor={f.id}>{f.label}</Label>
              <Input id={f.id} readOnly disabled placeholder={OWNER_TO_CONFIRM} />
              <p className="mt-1 text-xs text-muted-foreground">{f.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-md border p-4">
        <h3 className="font-display text-lg tracking-wide text-secondary">
          Terms &amp; Conditions text
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          The published page lives in <code>public/terms.html</code>. Editing it here needs the same
          storage, so the text box stays disabled for now.
        </p>
        <Textarea
          className="mt-3 min-h-40"
          readOnly
          disabled
          placeholder={OWNER_TO_CONFIRM}
          aria-label="Terms and Conditions text"
        />
      </section>
    </div>
  );
}
