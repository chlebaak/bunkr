"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Plus, Receipt, Trash2 } from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { useAppRouter } from "@/context/router";
import { calculateFinanceSummary } from "@/lib/finance";
import {
  createMemberNameMap,
  formatCzk,
  formatShortDate,
  pluralizeCs,
} from "@/lib/dates";
import {
  AlertBanner,
  EmptyState,
  SheetModal,
  TabHeader,
} from "@/components/ui";

/**
 * Obrazovka financí: bilance, návrh vyrovnání dluhů, zápis výdajů a historie plateb.
 */
export function FinanceView() {
  const {
    userId,
    members,
    expenses,
    payments,
    addExpense,
    deleteExpense,
    settleDebt,
  } = useFlatStore();
  const { searchParams } = useAppRouter();

  const initialDesc = searchParams.get("desc") ?? "";
  const [showAdd, setShowAdd] = useState(() => searchParams.get("add") === "1");
  const [showSettle, setShowSettle] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>(() =>
    members.map((m) => m.id)
  );

  const summary = useMemo(
    () => calculateFinanceSummary(members, expenses, payments, userId),
    [expenses, members, payments, userId]
  );

  const firstIOwe = summary.myTransfers.find((t) => t.fromUserId === userId);
  const otherMembers = useMemo(
    () => members.filter((m) => m.id !== userId),
    [members, userId]
  );

  const [settleTo, setSettleTo] = useState(
    firstIOwe?.toUserId ?? otherMembers[0]?.id ?? ""
  );
  const [settleAmount, setSettleAmount] = useState(
    firstIOwe ? String(firstIOwe.amount) : ""
  );

  const memberNameById = useMemo(() => createMemberNameMap(members), [members]);

  const toggleMember = (id: string) => {
    setSelectedMembers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const parsedAmount = Number(amountInput.replace(",", "."));
  const perPerson =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    selectedMembers.length > 0
      ? parsedAmount / selectedMembers.length
      : null;

  const handleAddExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const res = await addExpense({
      description: String(formData.get("description") ?? ""),
      amount: Number(String(formData.get("amount") ?? "").replace(",", ".")),
      paidBy: String(formData.get("paid_by") ?? userId),
      splitAmong: selectedMembers,
    });

    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else {
      setShowAdd(false);
      setAmountInput("");
    }
  };

  const handleSettle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await settleDebt(
      settleTo,
      Number(settleAmount.replace(",", "."))
    );

    setSubmitting(false);
    if (res.error) setError(res.error);
    else setShowSettle(false);
  };

  const history = useMemo(
    () =>
      [
        ...expenses.map((expense) => ({
          kind: "expense" as const,
          id: expense.id,
          at: expense.created_at,
          expense,
        })),
        ...payments.map((payment) => ({
          kind: "payment" as const,
          id: payment.id,
          at: payment.created_at,
          payment,
        })),
      ].sort((a, b) => b.at.localeCompare(a.at)),
    [expenses, payments]
  );

  return (
    <main className="px-4 pt-6 pb-6">
      <TabHeader
        title="Finance"
        action={
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAdd(true);
            }}
            aria-label="Přidat výdaj"
            className="bunkr-press flex h-9 w-9 items-center justify-center rounded-full bg-bunkr-sand text-bunkr-olive hover:bg-bunkr-sand-hover"
          >
            <Plus className="h-5 w-5" strokeWidth={2.2} />
          </button>
        }
      />

      <section className="bunkr-card mb-4 p-5">
        <p className="text-xs font-medium text-bunkr-muted">Tvůj zůstatek</p>
        <p
          className={`mt-1 text-3xl font-bold tracking-tight ${
            summary.myBalance < 0
              ? "text-bunkr-danger"
              : summary.myBalance > 0
              ? "text-bunkr-success"
              : "text-bunkr-olive"
          }`}
        >
          {summary.myBalance > 0 ? "+" : ""}
          {formatCzk(summary.myBalance)}
        </p>

        {summary.myTransfers.length > 0 ? (
          <ul className="mt-4 space-y-2 border-t border-bunkr-border/70 pt-3.5 text-sm">
            {summary.myTransfers.map((t, idx) => {
              const iOwe = t.fromUserId === userId;
              const otherName = iOwe
                ? memberNameById[t.toUserId] ?? "Člen"
                : memberNameById[t.fromUserId] ?? "Člen";
              return (
                <li
                  key={idx}
                  className="flex items-center justify-between text-bunkr-ink"
                >
                  <span>
                    {iOwe ? (
                      <>
                        Dlužíš <strong>{otherName}</strong>
                      </>
                    ) : (
                      <>
                        <strong>{otherName}</strong> ti dluží
                      </>
                    )}
                  </span>
                  <span
                    className={`font-semibold ${
                      iOwe ? "text-bunkr-danger" : "text-bunkr-success"
                    }`}
                  >
                    {formatCzk(t.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-bunkr-muted">
            S nikým nemáš otevřený dluh.
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowAdd(true);
            }}
            className="bunkr-btn-primary py-3 text-sm"
          >
            Přidat výdaj
          </button>
          <button
            type="button"
            disabled={otherMembers.length === 0}
            onClick={() => {
              setError(null);
              if (firstIOwe) {
                setSettleTo(firstIOwe.toUserId);
                setSettleAmount(String(firstIOwe.amount));
              }
              setShowSettle(true);
            }}
            className="bunkr-btn-secondary py-3 text-sm"
          >
            Vyrovnat dluh
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 px-1 text-xs font-semibold tracking-wider text-bunkr-muted uppercase">
          Historie plateb a výdajů
        </h2>

        {history.length === 0 ? (
          <EmptyState
            boxed
            icon={<Receipt className="h-5 w-5" />}
            title="Zatím žádné výdaje"
            description="Zapiš společný nákup nebo účet za internet a rozděl ho mezi byt."
          />
        ) : (
          <ul className="space-y-2.5">
            {history.map((entry, idx) => {
              if (entry.kind === "payment") {
                const p = entry.payment;
                return (
                  <li
                    key={`p-${p.id}`}
                    style={{ animationDelay: `${Math.min(idx, 5) * 25}ms` }}
                    className="bunkr-row-card animate-item-enter flex items-center justify-between px-4 py-3.5"
                  >
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-medium text-bunkr-ink">
                        <span>{memberNameById[p.from_user_id] ?? "Člen"}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-bunkr-olive" />
                        <span>{memberNameById[p.to_user_id] ?? "Člen"}</span>
                      </p>
                      <p className="text-xs text-bunkr-muted">
                        Vyrovnání · {formatShortDate(p.created_at)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-bunkr-success">
                      {formatCzk(Number(p.amount))}
                    </span>
                  </li>
                );
              }

              const e = entry.expense;
              const payerName = memberNameById[e.paid_by] ?? "Člen";
              const splitCount = e.expense_shares?.length ?? 0;

              return (
                <li
                  key={`e-${e.id}`}
                  style={{ animationDelay: `${Math.min(idx, 5) * 25}ms` }}
                  className="bunkr-row-card animate-item-enter flex items-center justify-between px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-bunkr-ink">
                      {e.description}
                    </p>
                    <p className="text-xs text-bunkr-muted">
                      Platil/a {payerName} ·{" "}
                      {pluralizeCs(splitCount, "osoba", "osoby", "osob")} ·{" "}
                      {formatShortDate(e.expense_date)}
                    </p>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2">
                    <span className="text-sm font-semibold text-bunkr-ink">
                      {formatCzk(Number(e.amount))}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteExpense(e.id)}
                      aria-label={`Smazat výdaj ${e.description}`}
                      className="bunkr-press rounded-lg p-1 text-bunkr-muted/50 hover:bg-bunkr-danger/10 hover:text-bunkr-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <SheetModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Přidat výdaj"
      >
        <form onSubmit={handleAddExpense} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Částka (Kč)
            </label>
            <input
              name="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="1"
              required
              autoFocus
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="450"
              className="bunkr-input text-base font-semibold"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Popis
            </label>
            <input
              name="description"
              type="text"
              required
              defaultValue={initialDesc}
              placeholder="např. Wi-Fi, nákup v Albertu"
              className="bunkr-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Kdo platil
            </label>
            <select name="paid_by" defaultValue={userId} className="bunkr-input">
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.id === userId ? "(ty)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-bunkr-muted">
                Dělí se mezi
              </label>
              {perPerson ? (
                <span className="text-xs font-semibold text-bunkr-olive">
                  {formatCzk(perPerson)} / osobu
                </span>
              ) : null}
            </div>
            <div className="space-y-1.5 rounded-2xl bg-white p-3">
              {members.map((m) => (
                <label
                  key={m.id}
                  className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-1.5 text-sm hover:bg-bunkr-bg/60"
                >
                  <span className="text-bunkr-ink">
                    {m.name} {m.id === userId ? "(ty)" : ""}
                  </span>
                  <input
                    type="checkbox"
                    checked={selectedMembers.includes(m.id)}
                    onChange={() => toggleMember(m.id)}
                    className="h-4 w-4 accent-bunkr-olive"
                  />
                </label>
              ))}
            </div>
          </div>

          {error ? <AlertBanner message={error} /> : null}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="bunkr-btn-secondary flex-1 py-3 text-sm"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bunkr-btn-primary flex-1 py-3 text-sm"
            >
              {submitting ? "Ukládám..." : "Uložit"}
            </button>
          </div>
        </form>
      </SheetModal>

      <SheetModal
        open={showSettle}
        onClose={() => setShowSettle(false)}
        title="Vyrovnat dluh"
      >
        <form onSubmit={handleSettle} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Komu posíláš peníze
            </label>
            <select
              value={settleTo}
              onChange={(e) => setSettleTo(e.target.value)}
              className="bunkr-input"
            >
              {otherMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Částka (Kč)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="1"
              required
              autoFocus
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              placeholder="200"
              className="bunkr-input text-base font-semibold"
            />
          </div>

          {error ? <AlertBanner message={error} /> : null}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowSettle(false)}
              className="bunkr-btn-secondary flex-1 py-3 text-sm"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bunkr-btn-primary flex-1 py-3 text-sm"
            >
              {submitting ? "Ukládám..." : "Vyrovnat"}
            </button>
          </div>
        </form>
      </SheetModal>
    </main>
  );
}
