"use client";

import { useRef, useState, type FormEvent } from "react";
import { Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { AppLink } from "@/context/router";
import { CheckCircle, EmptyState, TabHeader } from "@/components/ui";

/**
 * Sdílený nákupní seznam s optimistickými úpravami a propojením na zápis výdaje.
 */
export function ShoppingView() {
  const {
    shoppingItems,
    addShoppingItem,
    toggleShoppingItem,
    deleteShoppingItem,
    clearBoughtItems,
  } = useFlatStore();

  const formRef = useRef<HTMLFormElement>(null);
  const [adding, setAdding] = useState(false);

  const toBuy = shoppingItems.filter((i) => !i.bought);
  const bought = shoppingItems.filter((i) => i.bought);

  const boughtSummary = bought
    .map((i) => i.title)
    .slice(0, 4)
    .join(", ");
  const expenseHref = boughtSummary
    ? `/finance?add=1&desc=${encodeURIComponent(`Nákup: ${boughtSummary}`)}`
    : "/finance?add=1&desc=N%C3%A1kup";

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const title = String(formData.get("title") ?? "");
    const quantity = String(formData.get("quantity") ?? "");

    setAdding(true);
    const res = await addShoppingItem(title, quantity);
    setAdding(false);
    if (res.ok) formRef.current?.reset();
  };

  return (
    <main className="flex min-h-[calc(100dvh-5.5rem)] flex-col justify-between px-4 pt-6 pb-4">
      <div>
        <TabHeader title="Nákupy" />

        <form
          ref={formRef}
          onSubmit={handleAdd}
          className="bunkr-card mb-5 flex items-center gap-2 p-2.5"
        >
          <input
            name="title"
            type="text"
            required
            placeholder="Přidat položku..."
            className="min-w-0 flex-1 rounded-xl bg-transparent px-2.5 py-2 text-sm text-bunkr-ink outline-none placeholder:text-bunkr-muted"
          />
          <input
            name="quantity"
            type="text"
            placeholder="Mn."
            className="w-16 rounded-xl bg-bunkr-bg px-2.5 py-2 text-xs text-bunkr-ink outline-none placeholder:text-bunkr-muted"
          />
          <button
            type="submit"
            disabled={adding}
            aria-label="Přidat položku"
            className="bunkr-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bunkr-olive text-white hover:bg-bunkr-olive-hover disabled:opacity-60"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>

        {shoppingItems.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart className="h-7 w-7" strokeWidth={1.8} />}
            title="Nákupní seznam je prázdný"
            description="Přidej věci, které v bytě dochází. Ostatní je uvidí okamžitě."
          />
        ) : (
          <div className="space-y-5">
            <section>
              <h2 className="mb-2.5 px-1 text-xs font-semibold tracking-wider text-bunkr-muted uppercase">
                K nakoupení ({toBuy.length})
              </h2>
              {toBuy.length === 0 ? (
                <p className="px-1 text-sm text-bunkr-muted">
                  Všechno je nakoupeno!
                </p>
              ) : (
                <ul className="space-y-2">
                  {toBuy.map((item) => (
                    <li
                      key={item.id}
                      className="bunkr-row-card animate-item-enter flex items-center justify-between px-4 py-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleShoppingItem(item.id, true)}
                        className="bunkr-press flex flex-1 items-center gap-3.5 text-left"
                      >
                        <CheckCircle checked={false} />
                        <span className="text-[15px] text-bunkr-ink">
                          {item.title}
                          {item.quantity ? (
                            <span className="ml-2 text-xs text-bunkr-muted">
                              {item.quantity}
                            </span>
                          ) : null}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteShoppingItem(item.id)}
                        aria-label={`Smazat ${item.title}`}
                        className="bunkr-press ml-2 rounded-lg p-1.5 text-bunkr-muted/60 hover:bg-bunkr-danger/10 hover:text-bunkr-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {bought.length > 0 ? (
              <section>
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold tracking-wider text-bunkr-muted uppercase">
                    Nakoupeno ({bought.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => void clearBoughtItems()}
                    className="text-xs font-medium text-bunkr-olive hover:underline"
                  >
                    Vymazat nakoupené
                  </button>
                </div>
                <ul className="space-y-2">
                  {bought.map((item) => (
                    <li
                      key={item.id}
                      className="bunkr-row-card animate-item-enter flex items-center justify-between px-4 py-3 opacity-80"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleShoppingItem(item.id, false)}
                        className="bunkr-press flex flex-1 items-center gap-3.5 text-left"
                      >
                        <CheckCircle checked />
                        <span className="text-[15px] text-bunkr-muted line-through">
                          {item.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteShoppingItem(item.id)}
                        aria-label={`Smazat ${item.title}`}
                        className="bunkr-press ml-2 rounded-lg p-1.5 text-bunkr-muted/60 hover:text-bunkr-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>

      <div className="mt-6 pt-2">
        <AppLink href={expenseHref} className="bunkr-btn-primary w-full">
          Zapsat výdaj
        </AppLink>
      </div>
    </main>
  );
}
