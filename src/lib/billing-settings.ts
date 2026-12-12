import { accountNumberSchema, gstinSchema, ifscSchema } from "@/lib/validation";

/** What the admin types into the Business & Tax screen, before it is checked. */
export type BillingDraft = {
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

export const emptyBillingDraft: BillingDraft = {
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

export type BillingPayload = {
  document_mode: "receipt_only" | "tax_invoice";
  legal_name: string | null;
  gstin: string | null;
  registered_address: string | null;
  state_code: string | null;
  sac: string | null;
  rate_percent: number | null;
  invoice_prefix: string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  tax_profile_verified: boolean;
};

export type BillingCheck = { ok: true; payload: BillingPayload } | { ok: false; message: string };

/**
 * Checks the Business & Tax form before anything is saved. Every filled field
 * must be valid on its own; tax-invoice mode additionally needs the complete,
 * owner-confirmed profile. Returns the cleaned values to store.
 */
export function checkBillingDraft(draft: BillingDraft): BillingCheck {
  const fail = (message: string): BillingCheck => ({ ok: false, message });
  const legalName = draft.legal_name.replace(/\s+/g, " ").trim();
  const address = draft.registered_address.replace(/\s+/g, " ").trim();
  const state = draft.state_code.trim();
  const sac = draft.sac.trim();
  const prefix = draft.invoice_prefix.trim();
  const bankName = draft.bank_name.replace(/\s+/g, " ").trim();
  const rateText = draft.rate_percent.trim();

  if (legalName.length > 200) return fail("Legal entity name must be 200 characters or fewer.");
  if (address.length > 500) return fail("Registered address must be 500 characters or fewer.");
  if (state && !/^\d{2}$/.test(state)) return fail("GST state code must be two digits.");

  let gstin: string | null = null;
  if (draft.gstin.trim()) {
    const parsed = gstinSchema.safeParse(draft.gstin);
    if (!parsed.success) return fail("Enter a valid 15-character GSTIN.");
    gstin = parsed.data;
    if (state && gstin.slice(0, 2) !== state)
      return fail("The first two GSTIN digits must match the GST state code.");
  }

  if (sac && !/^\d{6}$/.test(sac)) return fail("SAC code must be six digits.");

  let rate: number | null = null;
  if (rateText) {
    rate = Number(rateText);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 28)
      return fail("GST rate must be more than 0 and at most 28.");
  }

  if (prefix.length > 12) return fail("Invoice number prefix must be 12 characters or fewer.");
  if (prefix && !/^[A-Za-z0-9-]+$/.test(prefix))
    return fail("Invoice number prefix can use letters, digits and hyphens only.");
  if (bankName.length > 120) return fail("Bank name must be 120 characters or fewer.");

  let account: string | null = null;
  if (draft.bank_account_number.trim()) {
    const parsed = accountNumberSchema.safeParse(draft.bank_account_number);
    if (!parsed.success) return fail("Bank account number must be 8–18 digits.");
    account = parsed.data;
  }

  let ifsc: string | null = null;
  if (draft.bank_ifsc.trim()) {
    const parsed = ifscSchema.safeParse(draft.bank_ifsc);
    if (!parsed.success) return fail("Enter a valid IFSC code.");
    ifsc = parsed.data;
  }

  const complete = Boolean(
    legalName && gstin && address && state && sac && rate && prefix && draft.tax_profile_verified,
  );
  if (draft.document_mode === "tax_invoice" && !complete)
    return fail(
      "Tax invoices need a complete GST profile, CA-confirmed tax details and owner verification.",
    );

  return {
    ok: true,
    payload: {
      document_mode: draft.document_mode,
      legal_name: legalName || null,
      gstin,
      registered_address: address || null,
      state_code: state || null,
      sac: sac || null,
      rate_percent: rate,
      invoice_prefix: prefix || null,
      bank_name: bankName || null,
      bank_account_number: account,
      bank_ifsc: ifsc,
      tax_profile_verified: draft.tax_profile_verified,
    },
  };
}

/** True when tax-invoice mode may be selected for this draft. */
export function isTaxProfileComplete(draft: BillingDraft): boolean {
  return checkBillingDraft({ ...draft, document_mode: "tax_invoice" }).ok;
}

/** Shared live pilot accepts business drafts, not tax activation or settlement bank writes. */
export function checkPilotBillingDraft(draft: BillingDraft): BillingCheck {
  if (draft.document_mode !== "receipt_only" || draft.tax_profile_verified)
    return {
      ok: false,
      message: "Tax invoices stay off until owner and CA verification is complete.",
    };
  if (draft.bank_name.trim() || draft.bank_account_number.trim() || draft.bank_ifsc.trim())
    return {
      ok: false,
      message: "Settlement bank changes require a separate verified owner review.",
    };
  return checkBillingDraft(draft);
}
