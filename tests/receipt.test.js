import { describe, expect, test } from "bun:test";
import { buildPaymentReceiptHtml } from "../src/lib/invoice";

describe("payment receipt", () => {
  test("shows the paid total and booking details without unverified tax calculations", () => {
    const html = buildPaymentReceiptHtml(
      {
        id: "booking-12345678",
        status: "completed",
        created_at: "2026-12-04T10:00:00.000Z",
        pickup_address: "Sector 25, Faridabad",
        drop_address: "NIT Faridabad",
        vehicle_type: "tata_ace",
        distance_km: 8.5,
        fare: 500,
        final_fare: 475,
        payment_method: "upi",
        payment_status: "paid",
      },
      { name: "Ravi Kumar", phone: "9876543210" },
      "Tata Ace",
    );

    expect(html).toContain("PAYMENT RECEIPT");
    expect(html).toContain("Amount paid");
    expect(html).toContain("₹ 475.00");
    expect(html).toContain("Booking reference");
    expect(html).toContain("Sector 25, Faridabad");
    expect(html).toContain("NIT Faridabad");
    expect(html).toContain("UPI");
    expect(html).toContain("This is a payment receipt, not a GST tax invoice.");
    expect(html).not.toMatch(/SAC|CGST|SGST|GST is charged|@ 2\.5%|@ 5%/i);
  });

  test("refuses to build a receipt before payment is confirmed", () => {
    expect(() =>
      buildPaymentReceiptHtml(
        {
          id: "booking-12345678",
          status: "completed",
          created_at: "2026-12-04T10:00:00.000Z",
          pickup_address: "Sector 25",
          drop_address: "NIT",
          vehicle_type: "tata_ace",
          distance_km: 1,
          fare: 100,
          payment_status: "pending",
        },
        { name: "Ravi Kumar", phone: "9876543210" },
        "Tata Ace",
      ),
    ).toThrow("A payment receipt is available only for completed, paid bookings");
  });

  test("refuses receipts for bookings that are not completed", () => {
    expect(() =>
      buildPaymentReceiptHtml(
        {
          id: "booking-12345678",
          status: "cancelled",
          created_at: "2026-12-04T10:00:00.000Z",
          pickup_address: "Sector 25",
          drop_address: "NIT",
          vehicle_type: "tata_ace",
          distance_km: 1,
          fare: 100,
          payment_status: "paid",
        },
        { name: "Ravi Kumar", phone: "9876543210" },
        "Tata Ace",
      ),
    ).toThrow("A payment receipt is available only for completed, paid bookings");
  });

  test("escapes customer and route text before inserting it into the receipt", () => {
    const html = buildPaymentReceiptHtml(
      {
        id: "booking-12345678",
        status: "completed",
        created_at: "2026-12-04T10:00:00.000Z",
        pickup_address: "<script>alert(1)</script>",
        drop_address: "NIT",
        vehicle_type: "tata_ace",
        distance_km: 1,
        fare: 100,
        payment_method: "cod",
        payment_status: "paid",
      },
      { name: "<b>Ravi</b>", phone: "9876543210" },
      "Tata Ace",
    );

    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("&lt;b&gt;Ravi&lt;/b&gt;");
  });
});
