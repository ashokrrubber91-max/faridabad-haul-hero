import { describe, expect, test } from "bun:test";
import { classifySignInAudience, teamDestination } from "../src/lib/login-separation";

const NOW = Date.parse("2026-12-19T12:00:00Z");

describe("separate team and customer/driver sign-in", () => {
  test("an admin is never treated as a customer or driver, even with those roles too", () => {
    expect(classifySignInAudience(["admin"], null, NOW)).toBe("admin");
    expect(classifySignInAudience(["customer", "driver", "admin"], null, NOW)).toBe("admin");
  });

  test("an active employee is a team account", () => {
    expect(classifySignInAudience(["customer"], { active: true, expires_at: null }, NOW)).toBe(
      "staff",
    );
    expect(
      classifySignInAudience([], { active: true, expires_at: "2027-01-01T00:00:00Z" }, NOW),
    ).toBe("staff");
  });

  test("switched-off or expired employees cannot use either sign-in", () => {
    expect(classifySignInAudience(["customer"], { active: false, expires_at: null }, NOW)).toBe(
      "blocked",
    );
    expect(
      classifySignInAudience(["driver"], { active: true, expires_at: "2026-12-01T00:00:00Z" }, NOW),
    ).toBe("blocked");
  });

  test("customers and drivers stay on their own sign-in", () => {
    expect(classifySignInAudience(["customer"], null, NOW)).toBe("public");
    expect(classifySignInAudience(["driver", "customer"], null, NOW)).toBe("public");
  });

  test("the admin sign-in admits only team accounts", () => {
    expect(teamDestination("admin")).toBe("/admin");
    expect(teamDestination("staff")).toBe("/team");
    expect(teamDestination("public")).toBeNull();
    expect(teamDestination("blocked")).toBeNull();
  });
});
