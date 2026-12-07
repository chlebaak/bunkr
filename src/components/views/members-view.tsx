"use client";

import { useState } from "react";
import { Check, Copy, UserMinus } from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { Avatar } from "@/components/avatar";
import { AlertBanner, SubpageHeader } from "@/components/ui";

/**
 * Přehled členů bytu, kopírování pozvánkového odkazu a správa členství pro vlastníka.
 */
export function MembersView() {
  const { userId, profile, flat, members, kickMember } = useFlatStore();
  const isOwner = profile.role === "owner";

  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/join/${flat.invite_code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API může být v ne-HTTPS prostředí nedostupné.
    }
  };

  const handleKick = async (memberId: string) => {
    setError(null);
    const res = await kickMember(memberId);
    if (res.error) setError(res.error);
  };

  return (
    <main className="px-4 pt-5 pb-6">
      <SubpageHeader title="Členové a pozvánka" backHref="/more" />

      <section className="bunkr-card mb-5 p-5 text-center">
        <p className="text-xs font-medium tracking-wider text-bunkr-muted uppercase">
          Pozvánkový kód bytu
        </p>
        <p className="mt-1.5 font-mono text-3xl font-bold tracking-[0.22em] text-bunkr-ink">
          {flat.invite_code}
        </p>
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="bunkr-btn-secondary mt-4 w-full py-3 text-sm"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" />
              Odkaz zkopírován
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Zkopírovat pozvánkový odkaz
            </>
          )}
        </button>
      </section>

      {error ? (
        <div className="mb-4">
          <AlertBanner message={error} />
        </div>
      ) : null}

      <h2 className="mb-2.5 px-1 text-xs font-semibold tracking-wider text-bunkr-muted uppercase">
        Členové bytu ({members.length})
      </h2>
      <ul className="space-y-2.5">
        {members.map((m, idx) => (
          <li
            key={m.id}
            style={{ animationDelay: `${Math.min(idx, 5) * 30}ms` }}
            className="bunkr-row-card animate-item-enter flex items-center justify-between px-4 py-3.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={m.name} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-bunkr-ink">
                  {m.name} {m.id === userId ? "(ty)" : ""}
                </p>
                <p className="truncate text-xs text-bunkr-muted">
                  {m.role === "owner" ? "Vlastník bytu" : "Spolubydlící"}
                </p>
              </div>
            </div>

            {isOwner && m.id !== userId ? (
              <button
                type="button"
                onClick={() => void handleKick(m.id)}
                aria-label={`Odebrat člena ${m.name}`}
                className="bunkr-press ml-2 flex items-center gap-1 rounded-xl bg-bunkr-danger/10 px-2.5 py-1.5 text-xs font-semibold text-bunkr-danger hover:bg-bunkr-danger/15"
              >
                <UserMinus className="h-3.5 w-3.5" />
                Odebrat
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
