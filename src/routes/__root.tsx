import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { OfflineBanner } from "@/components/OfflineBanner";
import { LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { SonaAssistant } from "@/components/assistant/SonaAssistant";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    const normalized = error instanceof Error ? error : new Error(String(error));
    reportLovableError(normalized, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MiniPort — Mini truck booking in Faridabad" },
      {
        name: "description",
        content:
          "Book a Tata Ace, Pickup or Tata 407 across Faridabad in minutes. Transparent fares, instant driver assignment.",
      },
      { property: "og:title", content: "MiniPort — Mini truck booking in Faridabad" },
      {
        property: "og:description",
        content: "Book a Tata Ace, Pickup or Tata 407 across Faridabad in minutes.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "MiniPort" },
      { property: "og:locale", content: "en_IN" },
      { property: "og:image", content: "/icons/icon-512.png" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:image", content: "/icons/icon-512.png" },
      { name: "theme-color", content: "#F97316" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "MiniPort" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/icons/icon-192.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const location = useLocation();
  const { role, profile, loading: authLoading, syncError, retryAccountSync } = useAuth();
  const isAdmin =
    role === "admin" &&
    location.pathname.startsWith("/admin") &&
    !location.pathname.startsWith("/admin/login");

  useEffect(() => {
    let mounted = true;
    import("@/integrations/supabase/client").then(({ supabase: client }) => {
      if (!mounted) return;
      const { data: sub } = client.auth.onAuthStateChange((event) => {
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        router.invalidate();
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      });
      (window as unknown as { __sbSub?: { unsubscribe: () => void } }).__sbSub = sub.subscription;
    });
    return () => {
      mounted = false;
      (window as unknown as { __sbSub?: { unsubscribe: () => void } }).__sbSub?.unsubscribe();
    };
  }, [queryClient, router]);

  const adminSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    window.location.replace("/admin/login");
  };

  return (
    <QueryClientProvider client={queryClient}>
      {isAdmin && (
        <div className="fixed right-3 top-3 z-[100] flex items-center gap-1 rounded-full border bg-background/95 p-1 shadow-lg backdrop-blur">
          <span className="hidden px-2 text-xs font-semibold text-secondary sm:inline-flex">
            <UserRound className="mr-1 h-3.5 w-3.5" />
            {profile?.name || "Admin"}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full text-destructive"
            onClick={() => void adminSignOut()}
          >
            <LogOut className="mr-1 h-3.5 w-3.5" />
            Logout
          </Button>
        </div>
      )}
      {authLoading ? (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background px-6">
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-lg">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
            <h2 className="text-lg font-semibold">Restoring your account</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Please wait while MiniPort restores your secure session.
            </p>
          </div>
        </div>
      ) : syncError ? (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background px-6">
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-lg">
            <h2 className="text-lg font-semibold">Account sync needed</h2>
            <p className="mt-2 text-sm text-muted-foreground">{syncError}</p>
            <Button className="mt-4 w-full" onClick={retryAccountSync}>
              Retry Account Sync
            </Button>
            <Button
              className="mt-2 w-full"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              Reload app
            </Button>
          </div>
        </div>
      ) : (
        <Outlet />
      )}
      {!authLoading && !syncError && (role === "customer" || role === "driver") && (
        <SonaAssistant />
      )}
      <Toaster richColors position="top-center" />
      <OfflineBanner />
    </QueryClientProvider>
  );
}
