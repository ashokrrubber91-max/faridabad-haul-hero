import { describe, expect, test } from "bun:test";
import { indianMobileFromWhatsApp } from "../src/lib/whatsapp-identity";

describe("WhatsApp sender identity", () => {
  test("a full Indian number maps to its account mobile", () => {
    expect(indianMobileFromWhatsApp("whatsapp:+919876543210")).toBe("9876543210");
    expect(indianMobileFromWhatsApp("+91 98765 43210")).toBe("9876543210");
  });

  test("a foreign number ending in the same ten digits is never matched", () => {
    expect(indianMobileFromWhatsApp("whatsapp:+19876543210")).toBeNull();
    expect(indianMobileFromWhatsApp("whatsapp:+449876543210")).toBeNull();
    expect(indianMobileFromWhatsApp("whatsapp:+9719876543210")).toBeNull();
    expect(indianMobileFromWhatsApp("whatsapp:+91919876543210")).toBeNull();
  });

  test("numbers without a country code or with an invalid mobile are rejected", () => {
    expect(indianMobileFromWhatsApp("whatsapp:9876543210")).toBeNull();
    expect(indianMobileFromWhatsApp("whatsapp:919876543210")).toBeNull();
    expect(indianMobileFromWhatsApp("whatsapp:+911234567890")).toBeNull();
    expect(indianMobileFromWhatsApp("")).toBeNull();
  });
});
