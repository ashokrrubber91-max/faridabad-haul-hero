import { describe, expect, test } from "bun:test";
import {
  cleanText,
  gstinChecksumValid,
  gstinSchema,
  ifscSchema,
  indianMobileSchema,
  normalizeIndianMobile,
  normalizeVehicleNumber,
  personNameSchema,
  upiSchema,
  vehicleNumberSchema,
  walletAmountError,
} from "../src/lib/validation";
import { friendlyError } from "../src/lib/errors";

describe("input rules", () => {
  test("phones must be numeric 10-digit Indian mobiles", () => {
    expect(normalizeIndianMobile("+91 98765 43210")).toBe("9876543210");
    expect(normalizeIndianMobile("09876543210")).toBe("9876543210");
    expect(normalizeIndianMobile("12345 67890")).toBeNull();
    expect(normalizeIndianMobile("98765")).toBeNull();
    expect(indianMobileSchema.safeParse("+91 98765 43210").data).toBe("9876543210");
    expect(indianMobileSchema.safeParse("1234567890").success).toBe(false);
  });
  test("vehicle numbers follow the Indian plate format", () => {
    expect(normalizeVehicleNumber("hr 51 ab 1234")).toBe("HR51AB1234");
    expect(normalizeVehicleNumber("DL1C1234")).toBe("DL1C1234");
    expect(normalizeVehicleNumber("ABCD")).toBeNull();
    expect(normalizeVehicleNumber("22 BH 1234 AA")).toBe("22BH1234AA");
    expect(normalizeVehicleNumber("22BH1234AA")).toBe("22BH1234AA");
    expect(vehicleNumberSchema.safeParse("22 BH 1234 AA").data).toBe("22BH1234AA");
    expect(vehicleNumberSchema.safeParse("HR51AB12").success).toBe(false);
  });
  test("GSTIN format and Luhn mod-36 checksum are validated", () => {
    expect(gstinChecksumValid("27AABCU9603R1ZN")).toBe(true);
    expect(gstinSchema.safeParse("27 AABCU9603R1ZN").success).toBe(true);
    expect(gstinSchema.safeParse("27AABCU9603R1ZX").success).toBe(false);
    expect(gstinSchema.safeParse("INVALID").success).toBe(false);
  });
  test("wallet amounts must be above zero and within limits", () => {
    expect(walletAmountError("0")).not.toBeNull();
    expect(walletAmountError("-50")).not.toBeNull();
    expect(walletAmountError("99")).not.toBeNull();
    expect(walletAmountError("100")).toBeNull();
    expect(walletAmountError("100001")).not.toBeNull();
    expect(walletAmountError("500", 300)).not.toBeNull();
  });
  test("names reject markup and stay within 80 characters", () => {
    expect(personNameSchema.safeParse("<script>").success).toBe(false);
    expect(personNameSchema.safeParse("Ravi Kumar").success).toBe(true);
    expect(personNameSchema.safeParse("राम कुमार").success).toBe(true);
    expect(personNameSchema.safeParse("Ravi123").success).toBe(false);
    expect(personNameSchema.safeParse("Ravi@Kumar").success).toBe(false);
    expect(personNameSchema.safeParse("A".repeat(81)).success).toBe(false);
    expect(cleanText("  hi <b>x</b>  ")).toBe("hi b x /b");
  });
  test("bank details", () => {
    expect(ifscSchema.safeParse("sbin0001234").success).toBe(true);
    expect(ifscSchema.safeParse("SBIN1234").success).toBe(false);
    expect(upiSchema.safeParse("ravi@okaxis").success).toBe(true);
    expect(upiSchema.safeParse("ravi@").success).toBe(false);
  });
  test("raw database errors never reach the user", () => {
    expect(friendlyError({ code: "42501", message: "permission denied for table bookings" })).toBe(
      "You don't have access to do that.",
    );
    expect(friendlyError(new Error('column "x" does not exist'))).toBe(
      "Something went wrong. Please try again.",
    );
    expect(friendlyError(new Error("Enter a valid UPI ID"))).toBe("Enter a valid UPI ID");
  });
});
