import { describe, expect, test } from "bun:test";
import { buildInvoiceHtml, invoiceNumber, taxBreakdown } from "../src/lib/invoice";
import {
  checkBillingDraft,
  checkPilotBillingDraft,
  emptyBillingDraft,
  isTaxProfileComplete,
} from "../src/lib/billing-settings";

// Dummy details for testing only; not a real registration.
const dummyDraft = {
  ...emptyBillingDraft,
  legal_name: "MiniPort Test Logistics (SAMPLE)",
  gstin: "06aaacm1234a1zc",
  registered_address: "Test Plot 1, Sector 0, Faridabad, Haryana 121001",
  state_code: "06",
  sac: "996511",
  rate_percent: "5",
  invoice_prefix: "TEST",
  bank_name: "Sample Bank",
  bank_account_number: "1234 5678 9012",
  bank_ifsc: "sbin0001234",
  tax_profile_verified: true,
};

const profile = {
  legalName: dummyDraft.legal_name,
  gstin: "06AAACM1234A1ZC",
  registeredAddress: dummyDraft.registered_address,
  stateCode: "06",
  sac: "996511",
  ratePercent: 5,
  invoicePrefix: "TEST",
  enabled: true,
};

const booking = {
  id: "3f2a1b9c-7d4e-4f6a-9b2c-1a2b3c4d5e6f",
  status: "completed",
  payment_status: "paid",
  created_at: "2026-11-07T09:30:00.000Z",
  pickup_address: "Sector 15, Faridabad",
  drop_address: "Sector 76, Faridabad",
  vehicle_type: "tata_ace",
  distance_km: 12.4,
  fare: 850,
  payment_method: "upi",
  final_fare: 840,
};

describe("tax invoice amounts", () => {
  test("taxable value, CGST and SGST always add up to the total paid", () => {
    expect(taxBreakdown(840, 5)).toEqual({ taxable: 800, cgst: 20, sgst: 20, gst: 40 });
    for (const [total, rate] of [
      [999, 18],
      [1234.5, 12],
      [101, 5],
      [57, 28],
    ]) {
      const t = taxBreakdown(total, rate);
      expect(t.cgst).toBe(t.sgst);
      expect(Math.round((t.taxable + t.cgst + t.sgst) * 100)).toBe(Math.round(total * 100));
    }
    expect(taxBreakdown(999, 18)).toEqual({
      taxable: 846.62,
      cgst: 76.19,
      sgst: 76.19,
      gst: 152.38,
    });
  });

  test("the invoice number carries the prefix set in business details", () => {
    expect(invoiceNumber(booking.id, booking.created_at, "TEST")).toBe("TEST/202611/3F2A1B9C");
    expect(invoiceNumber(booking.id, booking.created_at)).toBe("MP/202611/3F2A1B9C");
  });

  test("the invoice prints supplier, customer business and tax lines", () => {
    const html = buildInvoiceHtml(
      booking,
      {
        name: "Ravi Kumar",
        phone: "9876543210",
        gstin: "07AAACM1234A1ZA",
        businessName: "Ravi Traders (SAMPLE)",
        businessAddress: "Test Shop 2, Delhi",
      },
      "Tata Ace",
      profile,
    );
    for (const expected of [
      "TAX INVOICE",
      "No. TEST/202611/3F2A1B9C",
      "MiniPort Test Logistics (SAMPLE)",
      "GSTIN 06AAACM1234A1ZC",
      "State code 06",
      "SAC 996511",
      "Ravi Traders (SAMPLE)",
      "GSTIN: 07AAACM1234A1ZA",
      'Taxable value</td><td class="right">\u20b9 800.00',
      'CGST @ 2.50%</td><td class="right">\u20b9 20.00',
      'SGST @ 2.50%</td><td class="right">\u20b9 20.00',
      "\u20b9 840.00",
    ]) {
      expect(html).toContain(expected);
    }
  });
});

describe("business details form", () => {
  test("valid details are cleaned before saving", () => {
    const checked = checkBillingDraft({ ...dummyDraft, document_mode: "tax_invoice" });
    expect(checked.ok).toBe(true);
    expect(checked.payload).toMatchObject({
      document_mode: "tax_invoice",
      gstin: "06AAACM1234A1ZC",
      rate_percent: 5,
      bank_account_number: "123456789012",
      bank_ifsc: "SBIN0001234",
    });
  });

  test("receipt-only mode saves with the tax fields left empty", () => {
    const checked = checkBillingDraft(emptyBillingDraft);
    expect(checked.ok).toBe(true);
    expect(checked.payload.gstin).toBeNull();
    expect(checked.payload.document_mode).toBe("receipt_only");
  });

  test("tax-invoice mode stays locked until every detail is valid and confirmed", () => {
    expect(isTaxProfileComplete(dummyDraft)).toBe(true);
    expect(isTaxProfileComplete({ ...dummyDraft, tax_profile_verified: false })).toBe(false);
    expect(isTaxProfileComplete({ ...dummyDraft, legal_name: " " })).toBe(false);
    expect(isTaxProfileComplete({ ...dummyDraft, sac: "" })).toBe(false);
    expect(isTaxProfileComplete(emptyBillingDraft)).toBe(false);
  });

  test("wrong values are refused with a plain message", () => {
    const message = (patch) => {
      const r = checkBillingDraft({ ...dummyDraft, ...patch });
      return r.ok ? "" : r.message;
    };
    expect(message({ gstin: "06AAACM1234A1ZD" })).toBe("Enter a valid 15-character GSTIN.");
    expect(message({ state_code: "07" })).toBe(
      "The first two GSTIN digits must match the GST state code.",
    );
    expect(message({ sac: "9965" })).toBe("SAC code must be six digits.");
    expect(message({ rate_percent: "40" })).toBe("GST rate must be more than 0 and at most 28.");
    expect(message({ bank_account_number: "12AB" })).toBe(
      "Bank account number must be 8–18 digits.",
    );
    expect(message({ bank_ifsc: "SBIN1001234" })).toBe("Enter a valid IFSC code.");
  });
});

describe("shared pilot billing safety", () => {
  test("business drafts can save without enabling GST or writing bank details", () => {
    const r = checkPilotBillingDraft({
      ...emptyBillingDraft,
      legal_name: "Draft Business",
      gstin: "06AAACM1234A1ZC",
    });
    expect(r.ok).toBe(true);
    expect(r.payload.document_mode).toBe("receipt_only");
    expect(r.payload.tax_profile_verified).toBe(false);
    expect(r.payload.bank_account_number).toBeNull();
  });
  test("tax activation remains blocked even with complete sample details", () => {
    expect(checkPilotBillingDraft({ ...dummyDraft, document_mode: "tax_invoice" }).ok).toBe(false);
    expect(checkPilotBillingDraft({ ...emptyBillingDraft, tax_profile_verified: true }).ok).toBe(
      false,
    );
  });
  test("ordinary admins cannot save settlement bank details", () => {
    expect(
      checkPilotBillingDraft({ ...emptyBillingDraft, bank_account_number: "123456789012" }).ok,
    ).toBe(false);
    expect(checkPilotBillingDraft({ ...emptyBillingDraft, bank_name: "Sample Bank" }).ok).toBe(
      false,
    );
    expect(checkPilotBillingDraft({ ...emptyBillingDraft, bank_ifsc: "SBIN0001234" }).ok).toBe(
      false,
    );
  });
});
