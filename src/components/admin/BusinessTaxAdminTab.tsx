import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { firstIssue, gstinSchema } from "@/lib/validation";

type RpcResult = { data: unknown; error: { message: string } | null };
type RpcArgs = Record<string, unknown>;

const callRpc = (name: string, args?: RpcArgs): Promise<RpcResult> =>
  (supabase.rpc as unknown as (fn: string, params?: RpcArgs) => Promise<RpcResult>)(name, args);

type TaxForm = {
  legal_name: string;
  gstin: string;
  registered_address: string;
  state_code: string;
  sac: string;
  gst_rate: string;
  gst_inclusive: boolean;
  invoice_prefix: string;
  ca_confirmed: boolean;
};

const emptyTax: TaxForm = {
  legal_name: "",
  gstin: "",
  registered_address: "",
  state_code: "06",
  sac: "",
  gst_rate: "",
  gst_inclusive: true,
  invoice_prefix: "MP",
  ca_confirmed: false,
};

async function loadStaticPolicy(path: string): Promise<string> {
  try {
    const response = await fetch(path);
    if (!response.ok) return "";
    const html = await response.text();
    const document = new DOMParser().parseFromString(html, "text/html");
    document.querySelector("#owner-confirmation")?.remove();
    return document.body.innerText.trim();
  } catch {
    return "";
  }
}

const taxFields = [
  ["legal_name", "Legal business name"],
  ["gstin", "GSTIN"],
  ["state_code", "GST state code"],
  ["sac", "SAC"],
  ["gst_rate", "GST rate (%)"],
  ["invoice_prefix", "Invoice prefix"],
] as const;

export function BusinessTaxAdminTab() {
  const [tax, setTax] = useState<TaxForm>(emptyTax);
  const [terms, setTerms] = useState("");
  const [privacy, setPrivacy] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [ownerVerified, setOwnerVerified] = useState(false);
  const [termsPublished, setTermsPublished] = useState(false);
  const [privacyPublished, setPrivacyPublished] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const taxResult = await callRpc("miniport_get_business_tax_profile");
      const termsResult = await callRpc("miniport_get_legal_document", {
        _document_key: "terms",
      });
      const privacyResult = await callRpc("miniport_get_legal_document", {
        _document_key: "privacy",
      });
      const bankResult = await callRpc("miniport_get_owner_bank_details");
      if (!active) return;

      const taxData = taxResult.data as Partial<TaxForm> | null;
      if (!taxResult.error && taxData) {
        setTax({
          legal_name: String(taxData.legal_name ?? ""),
          gstin: String(taxData.gstin ?? ""),
          registered_address: String(taxData.registered_address ?? ""),
          state_code: String(taxData.state_code ?? "06"),
          sac: String(taxData.sac ?? ""),
          gst_rate: taxData.gst_rate == null ? "" : String(taxData.gst_rate),
          gst_inclusive: taxData.gst_inclusive !== false,
          invoice_prefix: String(taxData.invoice_prefix ?? "MP"),
          ca_confirmed: taxData.ca_confirmed === true,
        });
      }
      if (!termsResult.error) {
        const value = termsResult.data as {
          content?: string;
          draft_content?: string;
          published?: boolean;
        } | null;
        const savedContent = value?.draft_content?.trim() || value?.content?.trim() || "";
        setTerms(savedContent || (await loadStaticPolicy("/terms.html")));
        setTermsPublished(value?.published === true);
      }
      if (!privacyResult.error) {
        const value = privacyResult.data as {
          content?: string;
          draft_content?: string;
          published?: boolean;
        } | null;
        const savedContent = value?.draft_content?.trim() || value?.content?.trim() || "";
        setPrivacy(savedContent || (await loadStaticPolicy("/privacy.html")));
        setPrivacyPublished(value?.published === true);
      }
      if (!bankResult.error) {
        setOwnerVerified(true);
        const value = bankResult.data as {
          account_number?: string;
          bank_name?: string;
          ifsc?: string;
        } | null;
        setAccountNumber(value?.account_number ?? "");
        setBankName(value?.bank_name ?? "");
        setIfsc(value?.ifsc ?? "");
      }
      setStorageReady(!taxResult.error && !termsResult.error && !privacyResult.error);
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const saveTax = async () => {
    const gstinCheck = gstinSchema.safeParse(tax.gstin);
    if (!gstinCheck.success) return toast.error(firstIssue(gstinCheck));
    if (gstinCheck.data.slice(0, 2) !== tax.state_code) {
      return toast.error("GST state code must match the first two GSTIN characters");
    }
    if (!/^[0-9]{4,8}$/.test(tax.sac))
      return toast.error("SAC must contain 4 to 8 digits");
    if (!tax.gst_rate.trim() || ![0, 5, 12, 18, 28, 40].includes(Number(tax.gst_rate)))
      return toast.error("Choose a GST rate from the allowed list after CA confirmation");
    if (tax.legal_name.trim().length < 2 || tax.legal_name.trim().length > 160)
      return toast.error("Legal business name must be 2 to 160 characters");
    if (tax.registered_address.trim().length < 5 || tax.registered_address.trim().length > 500)
      return toast.error("Registered address must be 5 to 500 characters");
    if (!/^[A-Z0-9/-]{1,12}$/.test(tax.invoice_prefix.toUpperCase()))
      return toast.error("Invoice prefix must be 1 to 12 letters, digits, / or -");
    setSaving("tax");
    const result = await callRpc("miniport_save_business_tax_profile", {
      _legal_name: tax.legal_name,
      _gstin: gstinCheck.data,
      _registered_address: tax.registered_address,
      _state_code: tax.state_code,
      _sac: tax.sac,
      _gst_rate: Number(tax.gst_rate),
      _gst_inclusive: tax.gst_inclusive,
      _invoice_prefix: tax.invoice_prefix.toUpperCase(),
    });
    setSaving(null);
    if (result.error) return toast.error(result.error.message);
    setTax((old) => ({ ...old, ca_confirmed: false }));
    toast.success(
      "Business and tax details saved as unverified. CA confirmation must be recorded again.",
    );
  };

  const saveDocument = async (key: "terms" | "privacy", content: string) => {
    setSaving(key);
    const result = await callRpc("miniport_save_legal_document", {
      _document_key: key,
      _content: content,
    });
    setSaving(null);
    if (result.error) return toast.error(result.error.message);
    toast.success(key === "terms" ? "Terms draft saved" : "Privacy Policy draft saved");
  };

  const saveBank = async () => {
    setSaving("bank");
    const result = await callRpc("miniport_save_owner_bank_details", {
      _account_number: accountNumber.replace(/\s/g, ""),
      _bank_name: bankName,
      _ifsc: ifsc.toUpperCase(),
    });
    setSaving(null);
    if (result.error) return toast.error(result.error.message);
    toast.success("Bank detail change request submitted for manual verification");
  };

  const saveCaConfirmation = async () => {
    setSaving("ca");
    const result = await callRpc("miniport_set_ca_confirmation", {
      _confirmed: tax.ca_confirmed,
    });
    setSaving(null);
    if (result.error) return toast.error(result.error.message);
    toast.success(
      tax.ca_confirmed
        ? "CA review confirmation recorded"
        : "CA confirmation withdrawn; tax invoicing remains disabled",
    );
  };

  const publishDocument = async (key: "terms" | "privacy") => {
    if (!ownerVerified) return toast.error("Verified business owner access required");
    const approved = window.confirm(
      "Publish this legal document publicly? Confirm that the business owner has reviewed and approved its wording.",
    );
    if (!approved) return;
    setSaving("publish-" + key);
    const result = await callRpc("miniport_publish_legal_document", {
      _document_key: key,
    });
    setSaving(null);
    if (result.error) return toast.error(result.error.message);
    if (key === "terms") setTermsPublished(true);
    else setPrivacyPublished(true);
    toast.success(key === "terms" ? "Terms published" : "Privacy Policy published");
  };

  const verifyTax = async () => {
    setSaving("verify");
    const result = await callRpc("miniport_verify_tax_profile");
    setSaving(null);
    if (result.error) return toast.error(result.error.message);
    toast.success("Tax profile marked verified by the business owner");
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading protected business settings…</p>;
  }

  return (
    <div className="space-y-6">
      {!storageReady && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Post-pilot storage is not available in this database yet. The form is ready, but saving
          will remain unavailable until the reviewed migration is applied. No live database changes
          have been made by this screen.
        </div>
      )}

      <section className="space-y-4 rounded-lg border p-4">
        <div>
          <h3 className="font-semibold text-secondary">Business &amp; Tax details</h3>
          <p className="text-xs text-muted-foreground">
            Save the legal business profile. Tax invoice generation stays disabled until CA review
            and explicit owner verification.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {taxFields.map(([key, label]) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                value={tax[key]}
                onChange={(event) => setTax((old) => ({ ...old, [key]: event.target.value }))}
              />
            </div>
          ))}
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="registered_address">Registered business address</Label>
            <Textarea
              id="registered_address"
              value={tax.registered_address}
              onChange={(event) =>
                setTax((old) => ({ ...old, registered_address: event.target.value }))
              }
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={tax.gst_inclusive}
            onChange={(event) => setTax((old) => ({ ...old, gst_inclusive: event.target.checked }))}
          />
          GST is included in the fare (confirm with CA)
        </label>
        <div className="rounded-md border bg-muted/30 p-3">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={tax.ca_confirmed}
              disabled={!ownerVerified}
              onChange={(event) =>
                setTax((old) => ({ ...old, ca_confirmed: event.target.checked }))
              }
            />
            <span>
              I confirm that a qualified CA has reviewed the SAC, applicable GST rate and scheme,
              fare treatment, and place-of-supply rules for this business.
            </span>
          </label>
          <Button
            className="mt-3"
            size="sm"
            variant="outline"
            disabled={!ownerVerified || saving !== null}
            onClick={() => void saveCaConfirmation()}
          >
            {saving === "ca" ? "Saving…" : "Save CA review confirmation"}
          </Button>
        </div>
        <Button disabled={!storageReady || saving !== null} onClick={() => void saveTax()}>
          {saving === "tax" ? "Saving…" : "Save business & tax details"}
        </Button>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <div>
          <h3 className="font-semibold text-secondary">Bank settlement details</h3>
          <p className="text-xs text-muted-foreground">
            Only the independently verified business owner can view these details and submit a
            change request. Every change stays pending until bank proof is manually verified.
          </p>
        </div>
        {ownerVerified ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="settlement-account">Bank account number</Label>
              <Input
                id="settlement-account"
                inputMode="numeric"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="settlement-bank">Bank name</Label>
              <Input
                id="settlement-bank"
                value={bankName}
                onChange={(event) => setBankName(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="settlement-ifsc">IFSC code</Label>
              <Input
                id="settlement-ifsc"
                value={ifsc}
                onChange={(event) => setIfsc(event.target.value.toUpperCase())}
              />
            </div>
            <div className="sm:col-span-2">
              <Button disabled={saving !== null} onClick={() => void saveBank()}>
                {saving === "bank" ? "Submitting…" : "Request bank detail change"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
            Owner identity has not yet been configured in the protected database. Bank details are
            intentionally hidden and cannot be edited by ordinary admins. The owner record must be
            established through independent verification after the pilot.
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-lg border p-4">
        <div>
          <h3 className="font-semibold text-secondary">Terms &amp; Conditions editor</h3>
          <p className="text-xs text-muted-foreground">
            Plain text editor. Review legal wording before publishing a policy change.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Publication status:{" "}
          {termsPublished
            ? "Published version live; editor holds draft changes"
            : "Draft / not published"}
        </p>
        <Textarea rows={10} value={terms} onChange={(event) => setTerms(event.target.value)} />
        <Button
          disabled={!storageReady || saving !== null}
          onClick={() => void saveDocument("terms", terms)}
        >
          {saving === "terms" ? "Saving…" : "Save Terms draft"}
        </Button>
        <Button
          variant="outline"
          disabled={!ownerVerified || saving !== null || !terms.trim()}
          onClick={() => void publishDocument("terms")}
        >
          {saving === "publish-terms" ? "Publishing…" : "Publish Terms"}
        </Button>
      </section>

      <section className="space-y-3 rounded-lg border p-4">
        <div>
          <h3 className="font-semibold text-secondary">Privacy Policy editor</h3>
          <p className="text-xs text-muted-foreground">
            Plain text editor. Do not publish until processors and retention details are confirmed.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Publication status:{" "}
          {privacyPublished
            ? "Published version live; editor holds draft changes"
            : "Draft / not published"}
        </p>
        <Textarea rows={10} value={privacy} onChange={(event) => setPrivacy(event.target.value)} />
        <Button
          disabled={!storageReady || saving !== null}
          onClick={() => void saveDocument("privacy", privacy)}
        >
          {saving === "privacy" ? "Saving…" : "Save Privacy draft"}
        </Button>
        <Button
          variant="outline"
          disabled={!ownerVerified || saving !== null || !privacy.trim()}
          onClick={() => void publishDocument("privacy")}
        >
          {saving === "publish-privacy" ? "Publishing…" : "Publish Privacy Policy"}
        </Button>
      </section>

      <section className="rounded-lg border border-amber-300 p-4">
        <h3 className="font-semibold text-secondary">Enable tax invoicing</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This requires a CA-confirmed SAC, rate, tax scheme and place-of-supply treatment, plus
          verified legal identity and registered address. It must not be enabled just because a
          GSTIN was entered.
        </p>
        <Button
          variant="outline"
          disabled={!ownerVerified || !tax.ca_confirmed || saving !== null}
          onClick={() => void verifyTax()}
        >
          {saving === "verify" ? "Verifying…" : "Owner verification"}
        </Button>
      </section>
    </div>
  );
}
