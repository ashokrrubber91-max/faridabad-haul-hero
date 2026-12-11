import { describe, expect, test } from "bun:test";
import { buildBookingDocument, canIssueTaxInvoice, taxBreakdown } from "../src/lib/invoice.ts";

// Fictional preview fixture only; never persist this profile to Supabase.
const demo = {
  legalName: "MiniPort Preview Demo Private Limited",
  gstin: "06ABCDE1234F1Z5",
  registeredAddress: "Fictional Preview Park, Faridabad 121001",
  stateCode: "06",
  sac: "996511",
  ratePercent: 18,
  invoicePrefix: "DEMO",
  enabled: true,
};
const booking = {
  id: "preview-booking-12345678",
  status: "completed",
  payment_status: "paid",
  payment_method: "online",
  created_at: "2026-12-11T10:00:00.000Z",
  pickup_address: "Preview pickup",
  drop_address: "Preview drop",
  vehicle_type: "Tata Ace",
  distance_km: 12,
  fare: 1180,
  final_fare: 1180,
};
const party = {
  name: "Preview Customer",
  phone: "9999900000",
  gstin: "06FGHIJ5678K1Z2",
  businessName: "Preview Customer Demo",
  businessAddress: "Fictional address",
};

describe("isolated billing preview", () => {
  test("validates fictional profile and rejects missing profile", () => {
    expect(canIssueTaxInvoice(demo)).toBe(true);
    expect(canIssueTaxInvoice(null)).toBe(false);
  });
  test("tax-inclusive calculation reconciles exactly", () => {
    expect(taxBreakdown(1180, 18)).toEqual({ taxable: 1000, cgst: 90, sgst: 90, gst: 180 });
  });
  test("renders supplier, recipient, invoice number and tax rows", () => {
    const doc = buildBookingDocument(booking, party, "Tata Ace", demo);
    expect(doc.kind).toBe("tax-invoice");
    for (const value of [
      demo.legalName,
      demo.gstin,
      demo.registeredAddress,
      "TAX INVOICE",
      "DEMO/202612/PREVIEW-",
      party.gstin,
      "Taxable value",
      "CGST @ 9.00%",
      "SGST @ 9.00%",
      "₹ 1,180.00",
    ])
      expect(doc.html).toContain(value);
  });
  test("receipt-only output never claims GST or prints demo GSTIN", () => {
    const doc = buildBookingDocument(booking, party, "Tata Ace", null);
    expect(doc.kind).toBe("receipt");
    expect(doc.html).toContain("not a GST tax invoice");
    expect(doc.html).not.toContain(demo.gstin);
    expect(doc.html).not.toContain("CGST");
  });
  test("rejects mismatched GST state and missing supplier fields", () => {
    expect(canIssueTaxInvoice({ ...demo, gstin: "07ABCDE1234F1Z5" })).toBe(false);
    expect(canIssueTaxInvoice({ ...demo, legalName: " " })).toBe(false);
    expect(canIssueTaxInvoice({ ...demo, registeredAddress: "" })).toBe(false);
  });
});
