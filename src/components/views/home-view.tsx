"use client";

import { useMemo } from "react";
import { ChevronRight, Clock } from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { AppLink } from "@/context/router";
import { calculateFinanceSummary } from "@/lib/finance";
import {
  createMemberNameMap,
  formatCzk,
  formatPoints,
  getWeekStart,
  pluralizeCs,
} from "@/lib/dates";
import { Avatar } from "@/components/avatar";
import { CheckCircle, TabHeader } from "@/components/ui";

/**
 * Domovská obrazovka s přehledem vlastních úkolů, financí, nákupů a poslední aktivity.
 */
export function HomeView() {
  const {
    userId,
    profile,
    flat,
    members,
    tasks,
    shoppingItems,
    expenses,
    payments,
    toggleTask,
  } = useFlatStore();

  const currentWeek = getWeekStart(0);
  const memberNameById = useMemo(() => createMemberNameMap(members), [members]);

  const myTasks = useMemo(
    () =>
      tasks
        .filter(
          (t) => !t.skipped && t.week_start === currentWeek && t.assignee_id === userId
        )
        .sort((a, b) => Number(a.completed) - Number(b.completed)),
    [currentWeek, tasks, userId]
  );

  const pendingShopping = useMemo(
    () => shoppingItems.filter((i) => !i.bought).slice(0, 5),
    [shoppingItems]
  );

  const finance = useMemo(
    () => calculateFinanceSummary(members, expenses, payments, userId),
    [expenses, members, payments, userId]
  );

  const activities = useMemo(() => {
    const items = [
      ...expenses.slice(0, 4).map((exp) => ({
        id: `exp-${exp.id}`,
        text: `${memberNameById[exp.paid_by] ?? "Někdo"} zapsal/a výdaj ${formatCzk(Number(exp.amount))}`,
        at: exp.created_at,
      })),
      ...payments
        .filter((p) => (p.status ?? "confirmed") === "confirmed")
        .slice(0, 3)
        .map((pay) => ({
          id: `pay-${pay.id}`,
          text: `${memberNameById[pay.from_user_id] ?? "Někdo"} vyrovnal/a ${formatCzk(Number(pay.amount))} → ${memberNameById[pay.to_user_id] ?? "někomu"}`,
          at: pay.created_at,
        })),
      ...tasks
        .filter((t) => !t.skipped && t.completed && t.completed_at)
        .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""))
        .slice(0, 4)
        .map((task) => ({
          id: `task-${task.id}`,
          text: `${task.assignee_id ? memberNameById[task.assignee_id] ?? "Někdo" : "Někdo"} splnil/a úkol: ${task.title}`,
          at: task.completed_at!,
        })),
    ];

    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3);
  }, [expenses, memberNameById, payments, tasks]);

  return (
    <main className="px-4 pt-6 pb-4">
      <TabHeader
        title={flat.name}
        action={
          <AppLink
            href="/more/profile"
            aria-label="Profil"
            className="bunkr-press rounded-full"
          >
            <Avatar name={profile.name} size="md" />
          </AppLink>
        }
      />

      <div className="space-y-4">
        <section className="bunkr-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-bunkr-ink">
              Moje úkoly tento týden
            </h2>
            <AppLink
              href="/tasks"
              className="flex items-center gap-0.5 text-sm font-medium text-bunkr-olive hover:underline"
            >
              Všechny úkoly
              <ChevronRight className="h-4 w-4" />
            </AppLink>
          </div>

          {myTasks.length === 0 ? (
            <p className="py-2 text-sm text-bunkr-muted">
              Tento týden nemáš žádné přiřazené úkoly.
            </p>
          ) : (
            <ul className="divide-y divide-bunkr-border/60">
              {myTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between py-3 first:pt-1 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => void toggleTask(task.id)}
                    className="bunkr-press flex flex-1 items-center gap-3.5 text-left"
                  >
                    <CheckCircle checked={task.completed} />
                    <span
                      className={`text-[15px] transition-colors duration-150 ${
                        task.completed
                          ? "text-bunkr-muted line-through"
                          : "text-bunkr-ink"
                      }`}
                    >
                      {task.title}
                    </span>
                  </button>
                  <span className="ml-3 shrink-0 text-sm text-bunkr-muted">
                    {formatPoints(task.points)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bunkr-card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-bunkr-ink">
              Finance
            </h2>
            <AppLink
              href="/finance"
              className="flex items-center gap-0.5 text-sm font-medium text-bunkr-olive hover:underline"
            >
              Detail
              <ChevronRight className="h-4 w-4" />
            </AppLink>
          </div>

          {finance.myBalance < 0 ? (
            <p className="mb-3 text-[17px] font-bold text-bunkr-danger">
              Celkem dlužíš: {formatCzk(Math.abs(finance.myBalance))}
            </p>
          ) : finance.myBalance > 0 ? (
            <p className="mb-3 text-[17px] font-bold text-bunkr-success">
              Celkem ti dluží: {formatCzk(finance.myBalance)}
            </p>
          ) : (
            <p className="mb-3 text-[15px] font-semibold text-bunkr-olive">
              Všechny dluhy máš vyrovnané
            </p>
          )}

          {finance.pendingIncoming.length > 0 ? (
            <AppLink
              href="/finance"
              className="mb-3 flex items-center justify-between rounded-xl bg-bunkr-bg px-3 py-2 text-xs font-semibold text-bunkr-olive"
            >
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {pluralizeCs(
                  finance.pendingIncoming.length,
                  "platba čeká",
                  "platby čekají",
                  "plateb čeká"
                )}{" "}
                na potvrzení
              </span>
              <ChevronRight className="h-3.5 w-3.5" />
            </AppLink>
          ) : null}

          <AppLink href="/finance?add=1" className="bunkr-btn-secondary w-full">
            Přidat výdaj
          </AppLink>
        </section>

        <section className="bunkr-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-bunkr-ink">
              Nákupy
            </h2>
            <AppLink
              href="/shopping"
              className="flex items-center gap-0.5 text-sm font-medium text-bunkr-olive hover:underline"
            >
              Celý seznam
              <ChevronRight className="h-4 w-4" />
            </AppLink>
          </div>

          {pendingShopping.length === 0 ? (
            <p className="text-sm text-bunkr-muted">
              Nákupní seznam je zatím prázdný.
            </p>
          ) : (
            <ul className="space-y-2 text-[15px] text-bunkr-ink">
              {pendingShopping.map((item) => (
                <li key={item.id} className="flex items-baseline gap-2.5">
                  <span className="text-bunkr-ink">•</span>
                  <span>
                    {item.title}
                    {item.quantity ? (
                      <span className="ml-1.5 text-xs text-bunkr-muted">
                        ({item.quantity})
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bunkr-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-bunkr-ink">
              Poslední aktivita
            </h2>
            <AppLink
              href="/finance"
              className="flex items-center gap-0.5 text-sm font-medium text-bunkr-olive hover:underline"
            >
              Vše
              <ChevronRight className="h-4 w-4" />
            </AppLink>
          </div>

          {activities.length === 0 ? (
            <p className="text-sm text-bunkr-muted">
              Zatím tu není žádná aktivita. Přidej první úkol nebo výdaj!
            </p>
          ) : (
            <ul className="space-y-2.5 text-[14px] text-bunkr-ink">
              {activities.map((act) => (
                <li key={act.id}>{act.text}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
