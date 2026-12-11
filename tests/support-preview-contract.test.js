import { readFile } from "node:fs/promises";
import { describe, expect, test } from "bun:test";

// Static contract tests: no Supabase client, auth session, or live records are used.
describe("support flow preview contracts", () => {
  test("customer form creates conversations, sends messages and records normalized callback numbers", async () => {
    const source = await readFile(
      new URL("../src/components/support/HumanSupportPanel.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('.from("support_conversations")');
    expect(source).toContain('.from("support_messages")');
    expect(source).toContain('.from("support_callback_requests")');
    expect(source).toContain("normalizeIndianMobile(phone)");
    expect(source).toContain("phone_number: normalizedPhone");
    expect(source).toContain("callbackId: callback.id");
  });

  test("admin view displays callback phone and account phone alongside support messages", async () => {
    const source = await readFile(
      new URL("../src/components/admin/SupportGrievanceTab.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain('.from("support_messages")');
    expect(source).toContain('.from("support_callback_requests")');
    expect(source).toContain("c.phone_number");
    expect(source).toContain("personPhone(c.requester_id)");
  });

  test("review-only schema protects message ownership and callback number format", async () => {
    const sql = await readFile(
      new URL("../drizzle/migrations/0018_human_support_and_grievance.sql", import.meta.url),
      "utf8",
    );
    expect(sql).toContain("alter table public.support_messages enable row level security");
    expect(sql).toContain("new.sender_id is distinct from (select auth.uid())");
    expect(sql).toContain("phone_number ~ '^[6-9][0-9]{9}$'");
    expect(sql).toContain("public.has_role((select auth.uid()), 'admin'::public.app_role)");
  });
});
