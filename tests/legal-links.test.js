import { describe, expect, test } from "bun:test";
import { legalDraftPath } from "../src/lib/legal-links";

describe("legal document draft fallback", () => {
  test("terms opens the existing terms draft", () => {
    expect(legalDraftPath("terms")).toBe("/terms.html");
  });

  test("privacy opens the existing privacy draft", () => {
    expect(legalDraftPath("privacy")).toBe("/privacy.html");
  });

  test("an unknown document never opens a different policy", () => {
    expect(legalDraftPath("refunds")).toBeNull();
  });
});
