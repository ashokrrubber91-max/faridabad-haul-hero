/** Existing owner-review drafts used only until an approved policy is published. */
export function legalDraftPath(slug: string): string | null {
  if (slug === "terms") return "/terms.html";
  if (slug === "privacy") return "/privacy.html";
  return null;
}
