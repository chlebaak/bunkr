"use client";

import {
  Home,
  Check,
  CheckCircle2,
  ShoppingCart,
  CreditCard,
  MoreHorizontal,
} from "lucide-react";
import { AppLink, useAppRouter } from "@/context/router";

const NAV_TABS = [
  { href: "/", label: "Domů" },
  { href: "/tasks", label: "Úkoly" },
  { href: "/shopping", label: "Nákupy" },
  { href: "/finance", label: "Finance" },
  { href: "/more", label: "Více" },
] as const;

/**
 * Fixní spodní navigační lišta s okamžitým klientským přepínáním mezi 5 sekcemi.
 */
export function BottomNav() {
  const { pathname } = useAppRouter();

  return (
    <nav
      aria-label="Hlavní navigace"
      className="safe-bottom fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-bunkr-border bg-white/95 backdrop-blur-sm"
    >
      <div className="grid grid-cols-5 px-1 pt-2 pb-1">
        {NAV_TABS.map(({ href, label }) => {
          const isActive =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <AppLink
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`bunkr-press flex flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] ${
                isActive
                  ? "font-semibold text-bunkr-olive"
                  : "font-medium text-bunkr-muted hover:text-bunkr-ink"
              }`}
            >
              <NavIcon href={href} active={isActive} />
              <span>{label}</span>
            </AppLink>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Ikona položky spodní navigace s odlišením aktivního stavu.
 */
function NavIcon({
  href,
  active,
}: {
  href: (typeof NAV_TABS)[number]["href"];
  active: boolean;
}) {
  switch (href) {
    case "/":
      return (
        <Home
          className="h-[22px] w-[22px]"
          strokeWidth={active ? 2.2 : 1.75}
          fill={active ? "currentColor" : "none"}
        />
      );
    case "/tasks":
      return active ? (
        <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-bunkr-olive text-white">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      ) : (
        <CheckCircle2 className="h-[22px] w-[22px]" strokeWidth={1.75} />
      );
    case "/shopping":
      return (
        <ShoppingCart
          className="h-[22px] w-[22px]"
          strokeWidth={active ? 2.3 : 1.75}
        />
      );
    case "/finance":
      return (
        <CreditCard
          className="h-[22px] w-[22px]"
          strokeWidth={active ? 2.3 : 1.75}
        />
      );
    case "/more":
      return (
        <MoreHorizontal
          className="h-[22px] w-[22px]"
          strokeWidth={active ? 2.4 : 1.75}
        />
      );
  }
}
