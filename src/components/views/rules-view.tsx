"use client";

import { useRef, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { AlertBanner, SubpageHeader } from "@/components/ui";

/**
 * Seznam pravidel bytu s přidáváním a mazáním pro vlastníka.
 */
export function RulesView() {
  const { profile, rules, addRule, deleteRule } = useFlatStore();
  const isOwner = profile.role === "owner";

  const formRef = useRef<HTMLFormElement>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    const content = String(formData.get("content") ?? "");

    setAdding(true);
    const res = await addRule(content);
    setAdding(false);

    if (res.error) setError(res.error);
    else formRef.current?.reset();
  };

  return (
    <main className="px-4 pt-5 pb-6">
      <SubpageHeader title="Pravidla bytu" backHref="/more" />

      {isOwner ? (
        <form
          ref={formRef}
          onSubmit={handleAdd}
          className="bunkr-card mb-4 flex items-center gap-2 p-2.5"
        >
          <input
            name="content"
            required
            placeholder="Přidat nové pravidlo bytu..."
            className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-sm text-bunkr-ink outline-none placeholder:text-bunkr-muted"
          />
          <button
            type="submit"
            disabled={adding}
            aria-label="Přidat pravidlo"
            className="bunkr-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bunkr-olive text-white hover:bg-bunkr-olive-hover disabled:opacity-60"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>
      ) : null}

      {error ? (
        <div className="mb-4">
          <AlertBanner message={error} />
        </div>
      ) : null}

      {rules.length === 0 ? (
        <div className="bunkr-card animate-item-enter p-6 text-center">
          <p className="text-sm font-medium text-bunkr-ink">
            Zatím nejsou sepsána žádná pravidla.
          </p>
          <p className="mt-1 text-xs text-bunkr-muted">
            {isOwner
              ? "Přidej první dohodu nahoře (např. noční klid nebo návštěvy)."
              : "Pravidla může přidat vlastník bytu."}
          </p>
        </div>
      ) : (
        <ol className="space-y-2.5">
          {rules.map((rule, idx) => (
            <li
              key={rule.id}
              style={{ animationDelay: `${Math.min(idx, 5) * 30}ms` }}
              className="bunkr-row-card animate-item-enter flex items-start justify-between gap-3 px-4 py-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bunkr-sand text-xs font-bold text-bunkr-olive">
                  {idx + 1}
                </span>
                <p className="text-sm leading-relaxed text-bunkr-ink">
                  {rule.content}
                </p>
              </div>
              {isOwner ? (
                <button
                  type="button"
                  onClick={() => void deleteRule(rule.id)}
                  aria-label="Smazat pravidlo"
                  className="bunkr-press shrink-0 rounded-lg p-1 text-bunkr-muted/60 hover:bg-bunkr-danger/10 hover:text-bunkr-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
