"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Plus,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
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
import type { Expense, Payment } from "@/types/database";

type SettleMode = "send" | "receive";

/**
 * Obrazovka financí s potvrzováním vyrovnání, detailem rozdělení výdajů
 * a ochranou proti neoprávněnému mazání cizích záznamů.
 */
export function FinanceView() {
  const {
    userId,
    profile,
    members,
    expenses,
    payments,
    addExpense,
    deleteExpense,
    recordPayment,
    confirmPayment,
    deletePayment,
  } = useFlatStore();
  const { searchParams } = useAppRouter();
  const isOwner = profile.role === "owner";

  const initialDesc = searchParams.get("desc") ?? "";
  const [showAdd, setShowAdd] = useState(() => searchParams.get("add") === "1");
  const [showSettle, setShowSettle] = useState(false);
  const [settleMode, setSettleMode] = useState<SettleMode>("send");
  const [showAllFlatDebts, setShowAllFlatDebts] = useState(false);

  const [activeExpenseId, setActiveExpenseId] = useState<string | null>(null);
  const [activePaymentId, setActivePaymentId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState("");
  const [paidByInput, setPaidByInput] = useState(userId);
  const [selectedMembers, setSelectedMembers] = useState<string[]>(() =>
    members.map((m) => m.id)
  );

  const summary = useMemo(
    () => calculateFinanceSummary(members, expenses, payments, userId),
    [expenses, members, payments, userId]
  );

  const otherMembers = useMemo(
    () => members.filter((m) => m.id !== userId),
    [members, userId]
  );

  const [settleCounterparty, setSettleCounterparty] = useState(
    () => otherMembers[0]?.id ?? ""
  );
  const [settleAmount, setSettleAmount] = useState("");

  const memberNameById = useMemo(() => createMemberNameMap(members), [members]);

  const activeExpense: Expense | null = useMemo(
    () => expenses.find((e) => e.id === activeExpenseId) ?? null,
    [activeExpenseId, expenses]
  );
  const activePayment: Payment | null = useMemo(
    () => payments.find((p) => p.id === activePaymentId) ?? null,
    [activePaymentId, payments]
  );

  const openSettleModal = (
    mode: SettleMode,
    counterpartyId?: string,
    prefillAmount?: number
  ) => {
    setError(null);
    setSettleMode(mode);
    const defaultTransfer =
      mode === "send"
        ? summary.myTransfers.find((t) => t.fromUserId === userId)
        : summary.myTransfers.find((t) => t.toUserId === userId);

    const fallbackUser =
      mode === "send"
        ? defaultTransfer?.toUserId ?? otherMembers[0]?.id ?? ""
        : defaultTransfer?.fromUserId ?? otherMembers[0]?.id ?? "";

    setSettleCounterparty(counterpartyId ?? fallbackUser);
    const amt = prefillAmount ?? defaultTransfer?.amount;
    setSettleAmount(amt ? String(amt) : "");
    setShowSettle(true);
  };

  const toggleMember = (id: string) => {
    setSelectedMembers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const parsedAmount = Number(amountInput.replace(",", "."));
  const splitHint = useMemo(() => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return null;
    if (selectedMembers.length === 0) return null;
    if (selectedMembers.length === 1 && selectedMembers[0] !== paidByInput) {
      const debtorName = memberNameById[selectedMembers[0]] ?? "Člen";
      const payerName =
        paidByInput === userId ? "ti" : `členovi ${memberNameById[paidByInput] ?? ""}`;
      return `${debtorName} ${payerName} bude dlužit ${formatCzk(parsedAmount)}`;
    }
    return `${formatCzk(parsedAmount / selectedMembers.length)} / osobu`;
  }, [memberNameById, paidByInput, parsedAmount, selectedMembers, userId]);

  const handleAddExpense = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const res = await addExpense({
      description: String(formData.get("description") ?? ""),
      amount: Number(String(formData.get("amount") ?? "").replace(",", ".")),
      paidBy: paidByInput,
      splitAmong: selectedMembers,
    });

    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    } else {
      setShowAdd(false);
      setAmountInput("");
      setPaidByInput(userId);
    }
  };

  const handleRecordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const amount = Number(settleAmount.replace(",", "."));
    const res = await recordPayment({
      fromUserId: settleMode === "send" ? userId : settleCounterparty,
      toUserId: settleMode === "send" ? settleCounterparty : userId,
      amount,
    });

    setSubmitting(false);
    if (res.error) setError(res.error);
    else setShowSettle(false);
  };

  const handleDeleteExpense = async () => {
    if (!activeExpense) return;
    setSubmitting(true);
    setError(null);
    const res = await deleteExpense(activeExpense.id);
    setSubmitting(false);
    if (res.error) setError(res.error);
    else {
      setActiveExpenseId(null);
      setConfirmDelete(false);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    setSubmitting(true);
    setError(null);
    const res = await deletePayment(paymentId);
    setSubmitting(false);
    if (res.error) setError(res.error);
    else {
      setActivePaymentId(null);
      setConfirmDelete(false);
    }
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

  const hasPending =
    summary.pendingIncoming.length > 0 || summary.pendingOutgoing.length > 0;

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

      {/* Čekající platby k potvrzení */}
      {hasPending ? (
        <section className="bunkr-card animate-item-enter mb-4 space-y-3 border border-bunkr-olive/20 p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-bunkr-olive uppercase">
            <Clock className="h-3.5 w-3.5" />
            Čeká na potvrzení
          </p>

          {summary.pendingIncoming.map((pay) => (
            <div
              key={pay.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-bunkr-bg px-3.5 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-bunkr-ink">
                  <strong>{memberNameById[pay.from_user_id] ?? "Člen"}</strong>{" "}
                  poslal/a {formatCzk(Number(pay.amount))}
                </p>
                <p className="text-[11px] text-bunkr-muted">
                  Potvrď, jakmile peníze obdržíš
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void confirmPayment(pay.id)}
                  aria-label="Potvrdit platbu"
                  className="bunkr-press flex h-8 items-center gap-1 rounded-xl bg-bunkr-olive px-2.5 text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Potvrdit
                </button>
                <button
                  type="button"
                  onClick={() => void deletePayment(pay.id)}
                  aria-label="Zamítnout platbu"
                  className="bunkr-press flex h-8 w-8 items-center justify-center rounded-xl bg-white text-bunkr-danger"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {summary.pendingOutgoing.map((pay) => (
            <div
              key={pay.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-bunkr-bg/70 px-3.5 py-2.5 text-xs"
            >
              <span className="text-bunkr-muted">
                Čeká na potvrzení od{" "}
                <strong className="text-bunkr-ink">
                  {memberNameById[pay.to_user_id] ?? "člena"}
                </strong>{" "}
                · {formatCzk(Number(pay.amount))}
              </span>
              <button
                type="button"
                onClick={() => void deletePayment(pay.id)}
                className="bunkr-press shrink-0 font-semibold text-bunkr-danger hover:underline"
              >
                Zrušit
              </button>
            </div>
          ))}
        </section>
      ) : null}

      {/* Souhrnná karta bilance a rychlého vyrovnání */}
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
          <ul className="mt-4 space-y-2.5 border-t border-bunkr-border/70 pt-3.5 text-sm">
            {summary.myTransfers.map((t, idx) => {
              const iOwe = t.fromUserId === userId;
              const otherId = iOwe ? t.toUserId : t.fromUserId;
              const otherName = memberNameById[otherId] ?? "Člen";

              return (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-2 text-bunkr-ink"
                >
                  <div className="min-w-0">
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
                      className={`ml-2 font-semibold ${
                        iOwe ? "text-bunkr-danger" : "text-bunkr-success"
                      }`}
                    >
                      {formatCzk(t.amount)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openSettleModal(
                        iOwe ? "send" : "receive",
                        otherId,
                        t.amount
                      )
                    }
                    className="bunkr-press shrink-0 rounded-xl bg-bunkr-sand px-3 py-1.5 text-xs font-semibold text-bunkr-olive hover:bg-bunkr-sand-hover"
                  >
                    {iOwe ? "Zaplaceno" : "Přijato"}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-bunkr-muted">
            S nikým nemáš otevřený dluh.
          </p>
        )}

        {summary.otherTransfers.length > 0 ? (
          <div className="mt-3 border-t border-bunkr-border/60 pt-3">
            <button
              type="button"
              onClick={() => setShowAllFlatDebts((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-medium text-bunkr-muted hover:text-bunkr-ink"
            >
              <span>Ostatní dluhy v bytě ({summary.otherTransfers.length})</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 ${
                  showAllFlatDebts ? "rotate-180" : ""
                }`}
              />
            </button>
            {showAllFlatDebts ? (
              <ul className="mt-2.5 space-y-1.5 text-xs text-bunkr-muted">
                {summary.otherTransfers.map((t, idx) => (
                  <li key={idx} className="flex items-center justify-between">
                    <span>
                      {memberNameById[t.fromUserId] ?? "Člen"} →{" "}
                      {memberNameById[t.toUserId] ?? "Člen"}
                    </span>
                    <span className="font-semibold text-bunkr-ink">
                      {formatCzk(t.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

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
            onClick={() => openSettleModal("send")}
            className="bunkr-btn-secondary py-3 text-sm"
          >
            Vyrovnat dluh
          </button>
        </div>
      </section>

      {/* Historie výdajů a plateb */}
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
                const isPending = p.status === "pending";

                return (
                  <li
                    key={`p-${p.id}`}
                    style={{ animationDelay: `${Math.min(idx, 5) * 25}ms` }}
                    className="animate-item-enter"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setConfirmDelete(false);
                        setActivePaymentId(p.id);
                      }}
                      className="bunkr-row-card bunkr-press flex w-full items-center justify-between px-4 py-3.5 text-left"
                    >
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-medium text-bunkr-ink">
                          <span>{memberNameById[p.from_user_id] ?? "Člen"}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-bunkr-olive" />
                          <span>{memberNameById[p.to_user_id] ?? "Člen"}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-bunkr-muted">
                          {isPending ? "Čeká na potvrzení" : "Vyrovnání"} ·{" "}
                          {formatShortDate(p.created_at)}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold ${
                          isPending ? "text-bunkr-muted" : "text-bunkr-success"
                        }`}
                      >
                        {formatCzk(Number(p.amount))}
                      </span>
                    </button>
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
                  className="animate-item-enter"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setConfirmDelete(false);
                      setActiveExpenseId(e.id);
                    }}
                    className="bunkr-row-card bunkr-press flex w-full items-center justify-between px-4 py-3.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-bunkr-ink">
                        {e.description}
                      </p>
                      <p className="mt-0.5 text-xs text-bunkr-muted">
                        Platil/a {payerName} ·{" "}
                        {pluralizeCs(splitCount, "osoba", "osoby", "osob")} ·{" "}
                        {formatShortDate(e.expense_date)}
                      </p>
                    </div>
                    <span className="ml-3 shrink-0 text-sm font-semibold text-bunkr-ink">
                      {formatCzk(Number(e.amount))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modal: Přidat výdaj */}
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
            <select
              name="paid_by"
              value={paidByInput}
              onChange={(e) => setPaidByInput(e.target.value)}
              className="bunkr-input"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.id === userId ? "(ty)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-bunkr-muted">
                Dělí se mezi
              </label>
              <button
                type="button"
                onClick={() =>
                  setSelectedMembers(
                    selectedMembers.length === members.length
                      ? []
                      : members.map((m) => m.id)
                  )
                }
                className="text-xs font-semibold text-bunkr-olive hover:underline"
              >
                {selectedMembers.length === members.length
                  ? "Odznačit vše"
                  : "Vybrat všechny"}
              </button>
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
            {splitHint ? (
              <p className="mt-1.5 px-1 text-xs font-medium text-bunkr-olive">
                {splitHint}
              </p>
            ) : null}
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

      {/* Modal: Zapsat vyrovnání (Poslal jsem vs. Přijal jsem) */}
      <SheetModal
        open={showSettle}
        onClose={() => setShowSettle(false)}
        title="Vyrovnat dluh"
      >
        <div className="mb-4 grid grid-cols-2 rounded-2xl bg-bunkr-sand/60 p-1">
          <button
            type="button"
            onClick={() => setSettleMode("send")}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              settleMode === "send"
                ? "bg-white text-bunkr-ink shadow-xs"
                : "text-bunkr-muted"
            }`}
          >
            Zaplatil/a jsem
          </button>
          <button
            type="button"
            onClick={() => setSettleMode("receive")}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              settleMode === "receive"
                ? "bg-white text-bunkr-ink shadow-xs"
                : "text-bunkr-muted"
            }`}
          >
            Přijal/a jsem
          </button>
        </div>

        <form onSubmit={handleRecordPayment} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              {settleMode === "send"
                ? "Komu jsi peníze poslal/a"
                : "Od koho jsi peníze přijal/a"}
            </label>
            <select
              value={settleCounterparty}
              onChange={(e) => setSettleCounterparty(e.target.value)}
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

          <p className="text-xs leading-relaxed text-bunkr-muted">
            {settleMode === "send"
              ? "Platba se odešle ke schválení. Do bilance se započítá, jakmile příjemce potvrdí přijetí."
              : "Potvrzuješ, že jsi peníze už dostal/a — dluh se ihned odečte z bilance."}
          </p>

          {error ? <AlertBanner message={error} /> : null}

          <div className="flex gap-2.5 pt-1">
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
              {submitting
                ? "Ukládám..."
                : settleMode === "send"
                ? "Odeslat k potvrzení"
                : "Potvrdit přijetí"}
            </button>
          </div>
        </form>
      </SheetModal>

      {/* Modal: Detail výdaje s rozpisem podílů a chráněným mazáním */}
      <SheetModal
        open={Boolean(activeExpense)}
        onClose={() => {
          setActiveExpenseId(null);
          setConfirmDelete(false);
          setError(null);
        }}
        title={activeExpense?.description ?? "Detail výdaje"}
      >
        {activeExpense ? (
          <div className="space-y-4">
            <div className="bunkr-row-card divide-y divide-bunkr-border/60 text-sm">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Celková částka</span>
                <span className="text-base font-bold text-bunkr-ink">
                  {formatCzk(Number(activeExpense.amount))}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Zaplatil/a</span>
                <span className="font-semibold text-bunkr-ink">
                  {memberNameById[activeExpense.paid_by] ?? "Člen"}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Datum</span>
                <span className="text-bunkr-ink">
                  {formatShortDate(activeExpense.expense_date)}
                </span>
              </div>
            </div>

            <div>
              <p className="mb-2 px-1 text-xs font-semibold tracking-wider text-bunkr-muted uppercase">
                Rozdělení mezi členy
              </p>
              <ul className="bunkr-row-card divide-y divide-bunkr-border/60 text-sm">
                {(activeExpense.expense_shares ?? []).map((share) => (
                  <li
                    key={share.id}
                    className="flex items-center justify-between px-4 py-2.5"
                  >
                    <span className="text-bunkr-ink">
                      {memberNameById[share.debtor_id] ?? "Člen"}
                      {share.debtor_id === userId ? " (ty)" : ""}
                    </span>
                    <span className="font-semibold text-bunkr-ink">
                      {formatCzk(Number(share.amount))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {error ? <AlertBanner message={error} /> : null}

            {activeExpense.paid_by === userId || isOwner ? (
              confirmDelete ? (
                <div className="space-y-2 rounded-2xl bg-bunkr-danger/8 p-4">
                  <p className="text-xs font-medium text-bunkr-danger">
                    Opravdu chceš tento výdaj smazat? Zůstatky všech členů se
                    přepočítají.
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="bunkr-press flex-1 rounded-xl bg-white py-2.5 text-xs font-semibold text-bunkr-ink"
                    >
                      Zrušit
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDeleteExpense()}
                      className="bunkr-press flex-1 rounded-xl bg-bunkr-danger py-2.5 text-xs font-semibold text-white"
                    >
                      Smazat výdaj
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="bunkr-row-card bunkr-press flex w-full items-center justify-center gap-1.5 py-3 text-sm font-semibold text-bunkr-danger hover:bg-bunkr-danger/5"
                >
                  <Trash2 className="h-4 w-4" />
                  Smazat výdaj
                </button>
              )
            ) : (
              <p className="px-1 text-center text-xs text-bunkr-muted">
                Výdaj může smazat jen ten, kdo ho zaplatil, nebo vlastník bytu.
              </p>
            )}
          </div>
        ) : null}
      </SheetModal>

      {/* Modal: Detail platby */}
      <SheetModal
        open={Boolean(activePayment)}
        onClose={() => {
          setActivePaymentId(null);
          setConfirmDelete(false);
          setError(null);
        }}
        title="Detail platby"
      >
        {activePayment ? (
          <div className="space-y-4">
            <div className="bunkr-row-card divide-y divide-bunkr-border/60 text-sm">
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Částka</span>
                <span className="text-base font-bold text-bunkr-ink">
                  {formatCzk(Number(activePayment.amount))}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Odesílatel</span>
                <span className="font-semibold text-bunkr-ink">
                  {memberNameById[activePayment.from_user_id] ?? "Člen"}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Příjemce</span>
                <span className="font-semibold text-bunkr-ink">
                  {memberNameById[activePayment.to_user_id] ?? "Člen"}
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-bunkr-muted">Stav</span>
                <span
                  className={`font-semibold ${
                    activePayment.status === "pending"
                      ? "text-bunkr-muted"
                      : "text-bunkr-success"
                  }`}
                >
                  {activePayment.status === "pending"
                    ? "Čeká na potvrzení"
                    : "Potvrzeno"}
                </span>
              </div>
            </div>

            {error ? <AlertBanner message={error} /> : null}

            {activePayment.status === "pending" &&
            (activePayment.to_user_id === userId || isOwner) ? (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  await confirmPayment(activePayment.id);
                  setActivePaymentId(null);
                }}
                className="bunkr-btn-primary w-full py-3 text-sm"
              >
                Potvrdit přijetí platby
              </button>
            ) : null}

            {activePayment.to_user_id === userId ||
            isOwner ||
            (activePayment.from_user_id === userId &&
              activePayment.status === "pending") ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeletePayment(activePayment.id)}
                className="bunkr-row-card bunkr-press flex w-full items-center justify-center gap-1.5 py-3 text-sm font-semibold text-bunkr-danger"
              >
                <Trash2 className="h-4 w-4" />
                {activePayment.status === "pending"
                  ? activePayment.from_user_id === userId
                    ? "Zrušit odeslanou platbu"
                    : "Zamítnout platbu"
                  : "Stornovat platbu"}
              </button>
            ) : null}
          </div>
        ) : null}
      </SheetModal>
    </main>
  );
}
