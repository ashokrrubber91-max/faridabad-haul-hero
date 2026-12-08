import { useEffect, useMemo, useState } from "react";
import { Lock, ReceiptText, Save, ShieldCheck, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supportSupabase } from "@/lib/support-client";

type BillingDraft = {
  document_mode: "receipt_only" | "tax_invoice";
  legal_name: string;
  gstin: string;
  registered_address: string;
  state_code: string;
  sac: string;
  rate_percent: string;
  invoice_prefix: string;
  bank_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  tax_profile_verified: boolean;
};

const emptyDraft: BillingDraft = {
  document_mode: "receipt_only",
  legal_name: "",
  gstin: "",
  registered_address: "",
  state_code: "06",
  sac: "",
  rate_percent: "",
  invoice_prefix: "MP",
  bank_name: "",
  bank_account_number: "",
  bank_ifsc: "",
  tax_profile_verified: false,
};

const fields: Array<{ key: keyof BillingDraft; label: string; hint?: string }> = [
  { key: "legal_name", label: "Legal entity name", hint: "Exactly as printed on GST certificate" },
  { key: "gstin", label: "GSTIN", hint: "15-character GSTIN" },
  { key: "registered_address", label: "Registered address", hint: "As printed on GST certificate" },
  { key: "state_code", label: "GST state code", hint: "06 for Haryana" },
  { key: "sac", label: "SAC code", hint: "Six digits; confirm with your CA" },
  { key: "rate_percent", label: "GST rate (%)", hint: "Confirm the applicable rate with your CA" },
  { key: "invoice_prefix", label: "Invoice number prefix" },
  { key: "bank_name", label: "Bank name" },
  { key: "bank_account_number", label: "Bank account number", hint: "8–18 digits" },
  { key: "bank_ifsc", label: "IFSC code" },
];

export function BusinessTaxTab() {
  const [draft, setDraft] = useState<BillingDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    setLoadError(null);
    void (async () => {
      const { data, error } = await supportSupabase
        .from("business_billing_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setLoadError(error.message);
        toast.error("Could not load billing settings: " + error.message);
        setLoaded(true);
        return;
      }
      if (data) {
        setDraft({
          document_mode: data.document_mode === "tax_invoice" ? "tax_invoice" : "receipt_only",
          legal_name: data.legal_name ?? "",
          gstin: data.gstin ?? "",
          registered_address: data.registered_address ?? "",
          state_code: data.state_code ?? "06",
          sac: data.sac ?? "",
          rate_percent: data.rate_percent == null ? "" : String(data.rate_percent),
          invoice_prefix: data.invoice_prefix ?? "MP",
          bank_name: data.bank_name ?? "",
          bank_account_number: data.bank_account_number ?? "",
          bank_ifsc: data.bank_ifsc ?? "",
          tax_profile_verified: data.tax_profile_verified,
        });
      }
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const gstinValid = /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[A-Z0-9][A-Z0-9]$/.test(
    draft.gstin.trim().toUpperCase(),
  );
  const taxProfileComplete = useMemo(
    () =>
      Boolean(
        draft.legal_name.trim() &&
        gstinValid &&
        draft.registered_address.trim() &&
        /^\d{2}$/.test(draft.state_code) &&
        draft.gstin.trim().slice(0, 2) === draft.state_code &&
        /^\d{6}$/.test(draft.sac) &&
        Number(draft.rate_percent) > 0 &&
        Number(draft.rate_percent) <= 28 &&
        draft.invoice_prefix.trim() &&
        draft.tax_profile_verified,
      ),
    [draft, gstinValid],
  );

  const setField = (key: keyof BillingDraft, value: string | boolean) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (draft.document_mode === "tax_invoice" && !taxProfileComplete) {
      toast.error(
        "Tax invoices need a complete GST profile, CA-confirmed tax details and owner verification.",
      );
      return;
    }
    setBusy(true);
    try {
      const { data: auth } = await supportSupabase.auth.getUser();
      if (!auth.user) throw new Error("Admin session expired. Please sign in again.");
      const { error } = await supportSupabase.from("business_billing_settings").upsert(
        {
          id: true,
          document_mode: draft.document_mode,
          legal_name: draft.legal_name.trim() || null,
          gstin: draft.gstin.trim().toUpperCase() || null,
          registered_address: draft.registered_address.trim() || null,
          state_code: draft.state_code.trim() || null,
          sac: draft.sac.trim() || null,
          rate_percent: draft.rate_percent ? Number(draft.rate_percent) : null,
          invoice_prefix: draft.invoice_prefix.trim() || null,
          bank_name: draft.bank_name.trim() || null,
          bank_account_number: draft.bank_account_number.trim() || null,
          bank_ifsc: draft.bank_ifsc.trim().toUpperCase() || null,
          tax_profile_verified: draft.tax_profile_verified,
          updated_by: auth.user.id,
        },
        { onConflict: "id" },
      );
      if (error) throw error;
      toast.success(
        draft.document_mode === "receipt_only"
          ? "Saved. Customers will receive payment receipts only."
          : "Tax invoice mode saved. New eligible paid bookings will use the verified tax profile.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save billing settings.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {loadError && (
        <section className="rounded-md border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-sm font-medium text-destructive">
            Billing settings could not be loaded.
          </p>
          <p className="mt-1 break-words text-xs text-muted-foreground">{loadError}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            <RefreshCw className="mr-2 h-3.5 w-3.5" /> Retry loading
          </Button>
        </section>
      )}
      <section className="rounded-md border border-primary/30 bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <ReceiptText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <h3 className="font-semibold text-secondary">Customer document setting</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose exactly one document mode. The safe default is payment receipt only. Do not
              switch to tax invoices until the GST certificate is received and a CA verifies the tax
              details.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-background p-3">
                <input
                  type="radio"
                  name="document-mode"
                  checked={draft.document_mode === "receipt_only"}
                  onChange={() => setField("document_mode", "receipt_only")}
                />
                <span>
                  <strong className="block text-sm">Payment receipt only</strong>
                  <span className="text-xs text-muted-foreground">
                    Current mode — no GST/tax invoice.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-background p-3">
                <input
                  type="radio"
                  name="document-mode"
                  checked={draft.document_mode === "tax_invoice"}
                  disabled={!taxProfileComplete}
                  onChange={() => setField("document_mode", "tax_invoice")}
                />
                <span>
                  <strong className="block text-sm">GST tax invoice</strong>
                  <span className="text-xs text-muted-foreground">
                    Unlocks only after all tax details are complete and verified.
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-md border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg tracking-wide text-secondary">
            Business &amp; tax details
          </h3>
          <Badge variant={draft.document_mode === "tax_invoice" ? "default" : "secondary"}>
            {draft.document_mode === "tax_invoice" ? "Tax invoice mode" : "Receipt-only mode"}
          </Badge>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key}>
              <Label htmlFor={field.key}>{field.label}</Label>
              <Input
                id={field.key}
                value={String(draft[field.key])}
                onChange={(event) => setField(field.key, event.target.value)}
                disabled={!loaded || busy}
                autoComplete="off"
              />
              {field.hint && <p className="mt-1 text-xs text-muted-foreground">{field.hint}</p>}
            </div>
          ))}
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.tax_profile_verified}
            onChange={(event) => setField("tax_profile_verified", event.target.checked)}
            disabled={!loaded || busy}
          />
          I confirm the GST certificate details are genuine and the SAC/rate/inter-state treatment
          has been checked with a chartered accountant.
        </label>
      </section>

      <section className="rounded-md border p-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg tracking-wide text-secondary">
            How this affects customers
          </h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          In receipt-only mode, completed paid bookings download a payment receipt and completed
          cash bookings with pending collection download a trip receipt. No GST amount, CGST/SGST or
          tax invoice claim is shown.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Bank details are stored for admin reference only and are never printed on customer
          receipts.
        </p>
      </section>
      <Button onClick={() => void save()} disabled={!loaded || !!loadError || busy}>
        <Save className="mr-2 h-4 w-4" /> {busy ? "Saving…" : "Save billing settings"}
      </Button>
      <p className="text-xs text-muted-foreground">
        <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
        Receipt-only is selected by default. A tax invoice cannot be selected until the verified
        profile is complete.
      </p>
    </div>
  );
}
