import { createFileRoute } from "@tanstack/react-router";
import { PublicLegalDocument } from "@/components/legal/PublicLegalDocument";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — MiniPort" },
      { name: "description", content: "MiniPort Terms and Conditions." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <PublicLegalDocument
      documentKey="terms"
      title="Terms & Conditions"
      fallbackHref="/terms.html"
    />
  );
}
