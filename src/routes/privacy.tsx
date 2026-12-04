import { createFileRoute } from "@tanstack/react-router";
import { PublicLegalDocument } from "@/components/legal/PublicLegalDocument";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — MiniPort" },
      { name: "description", content: "MiniPort Privacy Policy." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <PublicLegalDocument
      documentKey="privacy"
      title="Privacy Policy"
      fallbackHref="/privacy.html"
    />
  );
}
