"use client";

import { useState } from "react";
import {
  BookOpen,
  ChevronRight,
  LogOut,
  Settings,
  User,
  Users,
} from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { AppLink } from "@/context/router";
import { pluralizeCs } from "@/lib/dates";
import { Avatar } from "@/components/avatar";
import { TabHeader } from "@/components/ui";

const MENU_ITEMS = [
  {
    href: "/more/rules",
    title: "Pravidla",
    subtitle: "Společné dohody a pravidla bytu",
    icon: BookOpen,
  },
  {
    href: "/more/members",
    title: "Členové a pozvánka",
    subtitle: "Pozvat spolubydlící kódem nebo odkazem",
    icon: Users,
  },
  {
    href: "/more/profile",
    title: "Profil",
    subtitle: "Upravit jméno a účet",
    icon: User,
  },
  {
    href: "/more/flat",
    title: "Nastavení bytu",
    subtitle: "Název bytu, adresa a správa",
    icon: Settings,
  },
] as const;

/**
 * Rozcestník sekce Více s přehledem profilu, nastavením bytu a odhlášením.
 */
export function MoreView() {
  const { profile, flat, members, logout } = useFlatStore();
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
  };

  return (
    <main className="px-4 pt-6 pb-6">
      <TabHeader title="Více" />

      <div className="bunkr-card mb-4 flex items-center gap-3.5 p-4">
        <Avatar name={profile.name} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-bunkr-ink">
            {profile.name}
          </p>
          <p className="truncate text-xs text-bunkr-muted">{profile.email}</p>
          <p className="mt-0.5 text-xs font-medium text-bunkr-olive">
            {flat.name} · {profile.role === "owner" ? "Vlastník" : "Člen"} ·{" "}
            {pluralizeCs(members.length, "člen", "členové", "členů")}
          </p>
        </div>
      </div>

      <nav className="bunkr-card divide-y divide-bunkr-border/60 overflow-hidden">
        {MENU_ITEMS.map(({ href, title, subtitle, icon: Icon }) => (
          <AppLink
            key={href}
            href={href}
            className="bunkr-press flex items-center justify-between px-4 py-4 hover:bg-bunkr-bg/50"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bunkr-sand/80 text-bunkr-olive">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[15px] font-medium text-bunkr-ink">{title}</p>
                <p className="text-xs text-bunkr-muted">{subtitle}</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-bunkr-muted" />
          </AppLink>
        ))}
      </nav>

      <div className="mt-5">
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleLogout()}
          className="bunkr-row-card bunkr-press flex w-full items-center justify-center gap-2 py-3.5 text-sm font-semibold text-bunkr-danger hover:bg-bunkr-danger/5 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          {signingOut ? "Odhlašuji..." : "Odhlásit se"}
        </button>
      </div>
    </main>
  );
}
