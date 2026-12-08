import type { Expense, Payment, Profile } from "@/types/database";

/** Návrh jednorázového převodu pro vyrovnání dluhu mezi dvěma členy bytu. */
export interface DebtTransfer {
  fromUserId: string;
  toUserId: string;
  amount: number;
}

/** Souhrnný výsledek výpočtu bilancí, vzájemných dluhů a nepotvrzených plateb. */
export interface FinanceSummary {
  balances: Record<string, number>;
  transfers: DebtTransfer[];
  myBalance: number;
  myTransfers: DebtTransfer[];
  otherTransfers: DebtTransfer[];
  pendingIncoming: Payment[];
  pendingOutgoing: Payment[];
}

/**
 * Spočítá čistý zůstatek každého člena a zjednodušený seznam vyrovnání (kdo komu kolik dluží).
 * Do bilance vstupují pouze potvrzené platby (`status !== "pending"`).
 *
 * @param members Seznam členů bytu.
 * @param expenses Výdaje včetně jejich podílů (`expense_shares`).
 * @param payments Zaznamenané vyrovnávací platby.
 * @param currentUserId ID aktuálně přihlášeného uživatele.
 */
export function calculateFinanceSummary(
  members: Profile[],
  expenses: Expense[],
  payments: Payment[],
  currentUserId: string
): FinanceSummary {
  const balances: Record<string, number> = Object.fromEntries(
    members.map((m) => [m.id, 0])
  );

  for (const exp of expenses) {
    balances[exp.paid_by] =
      (balances[exp.paid_by] ?? 0) + (Number(exp.amount) || 0);

    for (const share of exp.expense_shares ?? []) {
      balances[share.debtor_id] =
        (balances[share.debtor_id] ?? 0) - (Number(share.amount) || 0);
    }
  }

  const pendingIncoming: Payment[] = [];
  const pendingOutgoing: Payment[] = [];

  for (const pay of payments) {
    const status = pay.status ?? "confirmed";
    if (status === "pending") {
      if (pay.to_user_id === currentUserId) pendingIncoming.push(pay);
      else if (pay.from_user_id === currentUserId) pendingOutgoing.push(pay);
      continue;
    }

    const amount = Number(pay.amount) || 0;
    balances[pay.from_user_id] = (balances[pay.from_user_id] ?? 0) + amount;
    balances[pay.to_user_id] = (balances[pay.to_user_id] ?? 0) - amount;
  }

  for (const id of Object.keys(balances)) {
    const rounded = Math.round(balances[id] * 100) / 100;
    balances[id] = Math.abs(rounded) < 0.5 ? 0 : rounded;
  }

  const debtors = Object.entries(balances)
    .filter(([, bal]) => bal < -0.5)
    .map(([id, bal]) => ({ id, amount: -bal }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = Object.entries(balances)
    .filter(([, bal]) => bal > 0.5)
    .map(([id, bal]) => ({ id, amount: bal }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: DebtTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settled = Math.min(debtor.amount, creditor.amount);

    if (settled >= 0.5) {
      transfers.push({
        fromUserId: debtor.id,
        toUserId: creditor.id,
        amount: Math.round(settled),
      });
    }

    debtor.amount -= settled;
    creditor.amount -= settled;

    if (debtor.amount < 0.5) i++;
    if (creditor.amount < 0.5) j++;
  }

  const myTransfers = transfers.filter(
    (t) => t.fromUserId === currentUserId || t.toUserId === currentUserId
  );
  const otherTransfers = transfers.filter(
    (t) => t.fromUserId !== currentUserId && t.toUserId !== currentUserId
  );

  return {
    balances,
    transfers,
    myBalance: Math.round(balances[currentUserId] ?? 0),
    myTransfers,
    otherTransfers,
    pendingIncoming,
    pendingOutgoing,
  };
}
