import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type LegalKey = "terms" | "privacy";

type RpcResult = { data: unknown; error: { message: string } | null };

const readPublishedDocument = async (documentKey: LegalKey): Promise<string | null> => {
  const rpc = supabase.rpc as unknown as (
    name: string,
    args: { _document_key: LegalKey },
  ) => Promise<RpcResult>;
  const result = await rpc("miniport_get_public_legal_document", {
    _document_key: documentKey,
  });
  if (result.error) throw new Error(result.error.message);
  return typeof result.data === "string" && result.data.trim() ? result.data : null;
};

export function PublicLegalDocument({
  documentKey,
  title,
  fallbackHref,
}: {
  documentKey: LegalKey;
  title: string;
  fallbackHref: string;
}) {
  const document = useQuery({
    queryKey: ["public-legal-document", documentKey],
    queryFn: () => readPublishedDocument(documentKey),
    staleTime: 60_000,
  });

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-8">
      <header className="mb-6 flex items-center justify-between gap-4 border-b pb-4">
        <a href="/" className="font-display text-2xl tracking-wide text-secondary">
          MiniPort
        </a>
        <a href="/" className="text-sm text-primary underline">
          Home
        </a>
      </header>
      <h1 className="mb-5 font-display text-3xl tracking-wide text-secondary">{title}</h1>
      {document.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading the current policy…</p>
      ) : document.data ? (
        <article className="whitespace-pre-wrap break-words rounded-lg border bg-card p-5 text-sm leading-7 text-foreground">
          {document.data}
        </article>
      ) : (
        <section className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {document.isError
              ? "The published online copy could not be checked. The current static policy is shown below."
              : "No owner-published replacement exists yet. The current policy is shown below."}
          </p>
          <iframe
            title={title}
            src={fallbackHref}
            className="min-h-[75vh] w-full rounded-lg border bg-card"
          />
          <a
            href={fallbackHref}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-primary underline"
          >
            Open policy in a new tab
          </a>
        </section>
      )}
    </main>
  );
}
