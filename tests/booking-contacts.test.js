import { describe, expect, test } from "bun:test";
import { bookingPlaceSchema, pickupContactError } from "../src/lib/booking-input";

const base = { address: "Sector 15, Faridabad", lat: 28.4, lng: 77.3 };

describe("booking sender/receiver contacts", () => {
  test("a visually formatted mobile is stored as ten digits", () => {
    const r = bookingPlaceSchema.safeParse({
      ...base,
      contactName: "Ravi Kumar",
      contactPhone: "+91 98765-43210",
    });
    expect(r.success).toBe(true);
    expect(r.data.contactPhone).toBe("9876543210");
    expect(r.data.contactName).toBe("Ravi Kumar");
  });

  test("a landline or a too-short number is refused", () => {
    expect(bookingPlaceSchema.safeParse({ ...base, contactPhone: "0129-403-1234" }).success).toBe(
      false,
    );
    expect(bookingPlaceSchema.safeParse({ ...base, contactPhone: "98765" }).success).toBe(false);
    expect(bookingPlaceSchema.safeParse({ ...base, contactPhone: "1234567890" }).success).toBe(
      false,
    );
  });

  test("a name with markup or digits is refused", () => {
    expect(bookingPlaceSchema.safeParse({ ...base, contactName: "<b>Ravi</b>" }).success).toBe(
      false,
    );
    expect(bookingPlaceSchema.safeParse({ ...base, contactName: "Ravi123" }).success).toBe(false);
    expect(bookingPlaceSchema.safeParse({ ...base, contactName: "A" }).success).toBe(false);
  });

  test("a contact may be left out entirely", () => {
    expect(bookingPlaceSchema.safeParse(base).success).toBe(true);
    expect(
      bookingPlaceSchema.safeParse({ ...base, contactName: null, contactPhone: null }).success,
    ).toBe(true);
  });

  test("a Hindi name in Devanagari is accepted", () => {
    const r = bookingPlaceSchema.safeParse({ ...base, contactName: "रवि कुमार" });
    expect(r.success).toBe(true);
    expect(r.data.contactName).toBe("रवि कुमार");
  });
});

describe("shortcut pickup contact guard", () => {
  test("repeat and voice locations without contacts require confirmation", () => {
    expect(pickupContactError(base)).toBe(
      "Enter the pickup contact's valid 10-digit mobile number",
    );
  });
  test("older saved addresses with null or empty phones require confirmation", () => {
    expect(pickupContactError({ ...base, contactPhone: null })).not.toBeNull();
    expect(pickupContactError({ ...base, contactPhone: "" })).not.toBeNull();
    expect(pickupContactError({ ...base, contactPhone: "98765" })).not.toBeNull();
  });
  test("a saved sender phone is preserved, including formatted mobiles", () => {
    expect(pickupContactError({ ...base, contactPhone: "9876543210" })).toBeNull();
    expect(pickupContactError({ ...base, contactPhone: "+91 98765 43210" })).toBeNull();
  });
});
