/**
 * True when a request failed because the table or routine it needs is not
 * installed on the backend yet (a reviewed migration that is still waiting).
 * Screens use this to show "not switched on yet" instead of a raw error.
 */
export function isBackendFeatureMissing(err: unknown): boolean {
  if (typeof err !== "object" || err === null || !("code" in err)) return false;
  const code = String((err as { code: unknown }).code);
  return code === "42P01" || code === "PGRST205" || code === "PGRST202" || code === "42883";
}
