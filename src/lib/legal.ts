import { supabase } from "@/integrations/supabase/client";

/**
 * Fallback versions used before the reviewed legal-storage migration is installed.
 * Publishing a changed policy after that migration assigns a server-side version.
 */
export const TERMS_VERSION = "2026-09-14";
export const PRIVACY_VERSION = "2026-09-14";

export type ConsentSource = "signup" | "reconsent" | "login" | "account";

type PolicyVersions = {
  termsVersion: string;
  privacyVersion: string;
};

type VersionRpcResult = {
  data: unknown;
  error: { code?: string; message: string } | null;
};

async function getCurrentPolicyVersions(): Promise<PolicyVersions> {
  const result = await (supabase.rpc as unknown as (
    name: string,
  ) => Promise<VersionRpcResult>)("miniport_get_policy_versions");

  // The function is added by the reviewed post-pilot migration. Until then,
  // existing static-policy consent versions remain in force.
  if (result.error) {
    if (result.error.code === "PGRST202" || result.error.code === "42883") {
      return { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION };
    }
    throw new Error("Could not check current policy versions");
  }

  const value = result.data as
    | { terms_version?: unknown; privacy_version?: unknown }
    | null;
  return {
    termsVersion:
      typeof value?.terms_version === "string" ? value.terms_version : TERMS_VERSION,
    privacyVersion:
      typeof value?.privacy_version === "string" ? value.privacy_version : PRIVACY_VERSION,
  };
}

/**
 * Records acceptance server-side (account id, versions, timestamp, source).
 * Never throws: a recording hiccup must not strand a freshly verified sign-up.
 */
export async function recordConsent(source: ConsentSource): Promise<boolean> {
  try {
    const versions = await getCurrentPolicyVersions();
    const { error } = await supabase.rpc("record_consent", {
      _terms_version: versions.termsVersion,
      _privacy_version: versions.privacyVersion,
      _source: source,
    });
    return !error;
  } catch {
    return false;
  }
}

export type ConsentStatus = "granted" | "missing";

/** Pure decision: a failed lookup is an error, never an implied acceptance. */
export function consentStatusFrom(rowCount: number | null, failed: boolean): ConsentStatus {
  if (failed || rowCount === null) throw new Error("Could not check policy acceptance");
  return rowCount > 0 ? "granted" : "missing";
}

/**
 * True when this account has accepted the currently published policy versions.
 * Lookup errors throw so callers show a retry instead of assuming consent.
 */
export async function hasCurrentConsent(userId: string): Promise<boolean> {
  const versions = await getCurrentPolicyVersions();
  const { data, error } = await supabase
    .from("user_consents")
    .select("id")
    .eq("user_id", userId)
    .eq("terms_version", versions.termsVersion)
    .eq("privacy_version", versions.privacyVersion)
    .limit(1);
  return consentStatusFrom(error ? null : (data ?? []).length, Boolean(error)) === "granted";
}
