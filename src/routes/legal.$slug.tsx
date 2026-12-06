import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FileText, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/legal/$slug")({
  head: () => ({ meta: [{ title: "Legal information — MiniPort" }] }),
  component: PublicLegalDocument,
});

function PublicLegalDocument() {
  const { slug } = Route.useParams();
  const query = useQuery({
    queryKey: ["public-legal-document", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("legal_documents")
        .select("slug,title,content,version,published_at")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8 sm:py-12">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to MiniPort
      </Link>
      {query.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : query.isError ? (
        <section className="rounded-xl border p-6 text-center">
          <FileText className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Could not load this policy</h1>
          <p className="mt-1 text-sm text-muted-foreground">Please try again later.</p>
        </section>
      ) : !query.data ? (
        <section className="rounded-xl border p-6 text-center">
          <FileText className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Policy not available</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This document has not been published or the link is incorrect.
          </p>
        </section>
      ) : (
        <article className="rounded-xl border bg-card p-5 shadow-sm sm:p-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
            MiniPort · Legal information
          </p>
          <h1 className="mb-2 font-display text-3xl tracking-wide text-secondary">
            {query.data.title}
          </h1>
          <p className="mb-7 text-xs text-muted-foreground">
            Version {query.data.version}
            {query.data.published_at
              ? " · Updated " + new Date(query.data.published_at).toLocaleDateString("en-IN")
              : ""}
          </p>
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <ReactMarkdown>{query.data.content}</ReactMarkdown>
          </div>
        </article>
      )}
    </main>
  );
}
