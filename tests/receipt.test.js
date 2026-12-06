import { describe, expect, test } from "bun:test";
import {
  TAX_PROFILE,
  buildBookingDocument,
  buildInvoiceHtml,
  buildReceiptHtml,
  buildTripReceiptHtml,
  canDownloadBookingDocument,
  canIssueTaxInvoice,
  receiptNumber,
} from "../src/lib/invoice";

const booking = {
  id: "3f2a1b9c-7d4e-4f6a-9b2c-1a2b3c4d5e6f",
  status: "completed",
  payment_status: "paid",
  created_at: "2026-11-07T09:30:00.000Z",
  pickup_address: "Sector 15, Faridabad",
  drop_address: "Sector 76, Faridabad",
  vehicle_type: "tata_acex",
  distance_km: 12.4,
  fare: 850,
  coupon_discount: 100,
  coins_redeemed: 50,
  payment_method: "upi",
  overtime_charge: 40,
  loading_overtime_minutes: 12,
  unloading_overtime_minutes: 8,
  final_fare: 840,
};

const party = { name: "Ravi Kumar", phone: "9876543210", gstin: "06ABCDE1234F1Z5" };
const vehicle = "Tata Ace (small pickup)";

describe("customer document", () => {
  test("a verified tax profile does not exist, so the app issues a receipt", () => {
    expect(TAX_PROFILE).toBeNull();
    expect(canIssueTaxInvoice()).toBe(false);
    expect(buildBookingDocument(booking, party, vehicle).kind).toBe("receipt");
  });

  test("receipts are blocked until the ride is completed and payment is confirmed", () => {
    expect(() =>
      buildReceiptHtml({ ...booking, payment_status: "pending" }, party, vehicle),
    ).toThrow("A payment receipt is available only for completed, paid bookings");
    expect(() => buildReceiptHtml({ ...booking, status: "cancelled" }, party, vehicle)).toThrow(
      "A payment receipt is available only for completed, paid bookings",
    );
  });

  test("completed cash rides get a trip receipt while collection is pending", () => {
    const cashBooking = { ...booking, payment_method: "cod", payment_status: "pending" };
    expect(canDownloadBookingDocument(cashBooking)).toBe(true);

    const doc = buildBookingDocument(cashBooking, party, vehicle);
    expect(doc.kind).toBe("trip-receipt");
    expect(doc.html).toContain("TRIP RECEIPT");
    expect(doc.html).toContain("Total payable");
    expect(doc.html).toContain("Cash payment is still pending confirmation");
    expect(doc.html).not.toContain("PAYMENT RECEIPT");
    expect(doc.html).not.toContain("Amount paid");
    expect(doc.html).not.toContain("Total paid");
  });

  test("cash trip receipts never unlock for unfinished or non-cash rides", () => {
    const cashBooking = { ...booking, payment_method: "cod", payment_status: "pending" };
    expect(canDownloadBookingDocument({ ...cashBooking, status: "in_progress" })).toBe(false);
    expect(canDownloadBookingDocument({ ...cashBooking, payment_method: "upi" })).toBe(false);
    expect(() =>
      buildTripReceiptHtml({ ...cashBooking, status: "in_progress" }, party, vehicle),
    ).toThrow("A trip receipt is available only for completed cash bookings pending payment");
    expect(() =>
      buildTripReceiptHtml({ ...cashBooking, payment_method: "upi" }, party, vehicle),
    ).toThrow("A trip receipt is available only for completed cash bookings pending payment");
  });

  test("the receipt carries no tax wording at all", () => {
    const html = buildReceiptHtml(booking, party, vehicle);
    for (const banned of ["CGST", "SGST", "SAC", "Tax Invoice", "TAX INVOICE", "9965"]) {
      expect(html.includes(banned)).toBe(false);
    }
    // "GST" appears exactly once: the line saying this is not a tax invoice.
    expect(html.split("GST").length - 1).toBe(1);
    expect(html).toContain("PAYMENT RECEIPT");
    expect(html).toContain("This is a payment receipt, not a GST tax invoice.");
  });

  test("the receipt shows only what the customer actually paid", () => {
    const html = buildReceiptHtml(booking, party, vehicle);
    expect(html).toContain("\u20b9 840.00");
    expect(html).toContain("Amount paid");
    expect(html).toContain("Discounts applied");
    expect(html).toContain("Waiting charge (20 min beyond free loading/unloading time)");
    expect(html).toContain("Payment Receipt MP-R/202611/3F2A1B9C");
    expect(receiptNumber(booking.id, booking.created_at)).toBe("MP-R/202611/3F2A1B9C");
  });

  test("the customer GSTIN is not printed without the owner's decision", () => {
    const html = buildReceiptHtml(booking, { ...party, gstin: "06ABCDE1234F1Z5" }, vehicle);
    expect(html.includes("06ABCDE1234F1Z5")).toBe(false);
  });

  test("the tax-invoice builder refuses to run without a verified profile", () => {
    expect(() => buildInvoiceHtml(booking, party, vehicle)).toThrow(
      "A verified business tax profile is required before a tax invoice can be issued",
    );
    expect(buildBookingDocument(booking, party, vehicle, null).kind).toBe("receipt");
  });

  test("a complete, verified profile is the only thing that unlocks the invoice", () => {
    const good = {
      legalName: "MiniPort Logistics Pvt Ltd",
      gstin: "06ABCDE1234F1Z5",
      registeredAddress: "Plot 12, Sector 15, Faridabad, Haryana 121003",
      stateCode: "06",
      sac: "996599",
      ratePercent: 5,
      invoicePrefix: "MP",
      enabled: true,
    };
    expect(canIssueTaxInvoice(good)).toBe(true);
    expect(buildBookingDocument(booking, party, vehicle, good).kind).toBe("tax-invoice");
    expect(canIssueTaxInvoice({ ...good, enabled: false })).toBe(false);
    expect(canIssueTaxInvoice({ ...good, gstin: "07ABCDE1234F1Z5" })).toBe(false);
    expect(canIssueTaxInvoice({ ...good, sac: "9965" })).toBe(false);
    expect(canIssueTaxInvoice({ ...good, ratePercent: 0 })).toBe(false);
    expect(canIssueTaxInvoice({ ...good, registeredAddress: "  " })).toBe(false);
  });
});
