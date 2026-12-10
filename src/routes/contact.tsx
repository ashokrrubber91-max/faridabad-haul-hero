import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Headphones, Mail, Phone } from "lucide-react";
import { supportSupabase } from "@/lib/support-client";
import { isBackendFeatureMissing } from "@/lib/backend-availability";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact & Grievance — MiniPort" },
      {
        name: "description",
        content: "Official MiniPort customer support and grievance contact details.",
      },
      { property: "og:title", content: "Contact & Grievance — MiniPort" },
      {
        property: "og:description",
        content: "Official MiniPort customer support and grievance contact details.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const contact = useQuery({
    queryKey: ["public-contact-page"],
    queryFn: async () => {
      const { data, error } = await supportSupabase
        .from("support_contact_settings")
        .select(
          "customer_support_name,customer_support_email,customer_support_phone,grievance_officer_name,grievance_officer_designation,grievance_officer_email,grievance_officer_phone",
        )
        .eq("id", true)
        .maybeSingle();
      // Contact storage waits for a reviewed migration: show "not yet published".
      if (error && isBackendFeatureMissing(error)) return null;
      if (error) throw error;
      return data;
    },
  });
  const c = contact.data;
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <div className="flex items-center gap-3">
        <Headphones className="h-8 w-8 text-primary" />
        <div>
          <h1 className="font-display text-3xl text-secondary">Contact MiniPort</h1>
          <p className="text-sm text-muted-foreground">
            Customer support and grievance escalation · Faridabad
          </p>
        </div>
      </div>
      {contact.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading official contact details…</p>
      ) : contact.isError ? (
        <p role="alert" className="text-sm text-destructive">
          Contact details could not be loaded. Please try again later.
        </p>
      ) : c ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="surface-card space-y-2 p-5">
            <h2 className="font-display text-xl text-secondary">Customer support</h2>
            <p className="font-semibold">{c.customer_support_name || "Not published"}</p>
            {c.customer_support_email && (
              <a
                className="flex items-center gap-2 text-primary underline"
                href={`mailto:${c.customer_support_email}`}
              >
                <Mail className="h-4 w-4" />
                {c.customer_support_email}
              </a>
            )}
            {c.customer_support_phone && (
              <a
                className="flex items-center gap-2 text-primary underline"
                href={`tel:${c.customer_support_phone}`}
              >
                <Phone className="h-4 w-4" />
                {c.customer_support_phone}
              </a>
            )}
          </section>
          <section className="surface-card space-y-2 p-5">
            <h2 className="font-display text-xl text-secondary">Grievance officer</h2>
            <p className="font-semibold">{c.grievance_officer_name || "Not published"}</p>
            {c.grievance_officer_designation && (
              <p className="text-sm">{c.grievance_officer_designation}</p>
            )}
            {c.grievance_officer_email && (
              <a
                className="flex items-center gap-2 text-primary underline"
                href={`mailto:${c.grievance_officer_email}`}
              >
                <Mail className="h-4 w-4" />
                {c.grievance_officer_email}
              </a>
            )}
            {c.grievance_officer_phone && (
              <a
                className="flex items-center gap-2 text-primary underline"
                href={`tel:${c.grievance_officer_phone}`}
              >
                <Phone className="h-4 w-4" />
                {c.grievance_officer_phone}
              </a>
            )}
          </section>
        </div>
      ) : (
        <section className="surface-card p-5">
          <p className="font-medium">Official contact details have not yet been published.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            MiniPort will display verified support and grievance contact information here once the
            owner adds and publishes it in the Admin Panel.
          </p>
        </section>
      )}
      <p className="text-xs text-muted-foreground">
        Do not share passwords, OTPs or full payment credentials when contacting support.
      </p>
    </main>
  );
}
