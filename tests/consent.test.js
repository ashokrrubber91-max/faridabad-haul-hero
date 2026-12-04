import { describe, expect, test } from "bun:test";
import { consentStatusFrom } from "../src/lib/legal";

describe("legal consent lookup", () => {
  test("grants only when a current-version acceptance row exists", () => {
    expect(consentStatusFrom(1, false)).toBe("granted");
  });

  test("returns missing when no current-version acceptance row exists", () => {
    expect(consentStatusFrom(0, false)).toBe("missing");
  });

  test("fails closed when the acceptance lookup fails or is unknown", () => {
    expect(() => consentStatusFrom(null, true)).toThrow("Could not check policy acceptance");
    expect(() => consentStatusFrom(null, false)).toThrow("Could not check policy acceptance");
  });
});
