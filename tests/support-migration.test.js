import { readFile } from "node:fs/promises";
import { describe, expect, test } from "bun:test";

const migration = await readFile(
  new URL("../drizzle/migrations/0018_human_support_and_grievance.sql", import.meta.url),
  "utf8",
);

describe("human support migration safety", () => {
  test("creates each support table exactly once and enables RLS", () => {
    for (const table of [
      "support_contact_settings",
      "support_conversations",
      "support_messages",
      "support_callback_requests",
    ]) {
      expect(
        migration.match(new RegExp(`create table if not exists public\\.${table}`, "g")),
      ).toHaveLength(1);
      expect(migration).toContain(`alter table public.${table} enable row level security`);
    }
  });

  test("public contact details are visible only after explicit publication", () => {
    expect(migration).toContain("is_published is true");
    expect(migration).toContain("public.has_role((select auth.uid()), 'admin'::public.app_role)");
  });

  test("conversation and message roles are verified against database roles", () => {
    expect(migration).toContain("user_role::public.app_role");
    expect(migration).toContain("sender_role::public.app_role");
    expect(migration).toContain("new.sender_id is distinct from (select auth.uid())");
  });

  test("callback phone numbers must be valid Indian 10-digit mobiles", () => {
    expect(migration).toContain("phone_number ~ '^[6-9][0-9]{9}$'");
  });

  test("Realtime publication additions are guarded against duplicates", () => {
    expect(migration).toContain("pg_publication_tables");
    expect(migration.match(/execute 'alter publication supabase_realtime add table/g)).toHaveLength(
      3,
    );
  });
});
