import { describe, expect, test } from "bun:test";
import { isBackendFeatureMissing } from "../src/lib/backend-availability.ts";

describe("optional backend features", () => {
  test("a table that is not installed yet counts as switched off", () => {
    expect(isBackendFeatureMissing({ code: "PGRST205", message: "Could not find the table" })).toBe(
      true,
    );
    expect(isBackendFeatureMissing({ code: "42P01", message: "relation does not exist" })).toBe(
      true,
    );
  });
  test("a routine that is not installed yet counts as switched off", () => {
    expect(isBackendFeatureMissing({ code: "PGRST202" })).toBe(true);
  });
  test("a permission or network failure is still reported as an error", () => {
    expect(isBackendFeatureMissing({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isBackendFeatureMissing(new Error("Failed to fetch"))).toBe(false);
    expect(isBackendFeatureMissing(null)).toBe(false);
  });
});
