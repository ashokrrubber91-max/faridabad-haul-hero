import { Link, useRouterState } from "@tanstack/react-router";
import { Gift, Home, Package, Wallet, User, Truck } from "lucide-react";

export function BottomNav({ variant }: { variant: "customer" | "driver" }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const tabs =
    variant === "customer"
      ? ([
          { to: "/customer", label: "Home", icon: Home },
          { to: "/orders", label: "Orders", icon: Package },
          { to: "/wallet", label: "Wallet", icon: Wallet },
          { to: "/refer", label: "Refer", icon: Gift },
          { to: "/account", label: "Account", icon: User },
        ] as const)
      : ([
          { to: "/driver", label: "Home", icon: Truck },
          { to: "/driver-rides", label: "Rides", icon: Package },
          { to: "/wallet", label: "Earnings", icon: Wallet },
          { to: "/refer", label: "Refer", icon: Gift },
          { to: "/account", label: "Account", icon: User },
        ] as const);
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-background/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-20px_rgba(17,24,39,0.35)] backdrop-blur-xl"
    >
      <ul className="mx-auto flex max-w-5xl px-1">
        {tabs.map((t) => {
          const active = pathname === t.to;
          const Icon = t.icon;
          return (
            <li key={t.to} className="min-w-0 flex-1">
              <Link
                to={t.to}
                aria-current={active ? "page" : undefined}
                className={
                  "relative flex min-h-[62px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold tracking-wide transition-colors " +
                  (active
                    ? "text-primary before:absolute before:inset-x-3 before:top-0 before:h-[3px] before:rounded-b-full before:bg-primary"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                <span
                  className={
                    "grid h-8 w-10 place-items-center rounded-xl transition-colors " +
                    (active ? "bg-primary/10" : "bg-transparent")
                  }
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.5 : 1.9} />
                </span>
                <span className="max-w-full truncate">{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
