"use client";

import { useMemo, useState } from "react";
import { useFlatStore } from "@/context/flat-store";
import { formatPoints, getMonthRange, getWeekStart } from "@/lib/dates";
import { SubpageHeader } from "@/components/ui";

/**
 * Statistika přidělených bodů členů bytu s plynulým přepínáním mezi týdnem a měsícem.
 */
export function TasksPointsView() {
  const { userId, members, tasks } = useFlatStore();
  const [period, setPeriod] = useState<"week" | "month">("week");

  const currentWeek = getWeekStart(0);
  const { start: monthStart, end: monthEnd } = getMonthRange();

  const { weeklyPoints, monthlyPoints } = useMemo(() => {
    const weekTotals: Record<string, number> = {};
    const monthTotals: Record<string, number> = {};

    for (const task of tasks) {
      if (!task.assignee_id) continue;
      if (task.week_start === currentWeek) {
        weekTotals[task.assignee_id] =
          (weekTotals[task.assignee_id] ?? 0) + task.points;
      }
      if (task.week_start >= monthStart && task.week_start <= monthEnd) {
        monthTotals[task.assignee_id] =
          (monthTotals[task.assignee_id] ?? 0) + task.points;
      }
    }

    return { weeklyPoints: weekTotals, monthlyPoints: monthTotals };
  }, [currentWeek, monthEnd, monthStart, tasks]);

  const activeMap = period === "week" ? weeklyPoints : monthlyPoints;
  const rows = members
    .map((member) => ({ member, points: activeMap[member.id] ?? 0 }))
    .sort((a, b) => b.points - a.points);

  const maxPoints = Math.max(1, ...rows.map((r) => r.points));

  return (
    <main className="px-4 pt-5 pb-6">
      <SubpageHeader title="Přehled bodů" backHref="/tasks" />

      <div className="relative mb-6 grid grid-cols-2 rounded-2xl bg-bunkr-sand/60 p-1">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-white shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
          style={{
            transform: period === "month" ? "translateX(100%)" : "translateX(0)",
          }}
        />
        <button
          type="button"
          onClick={() => setPeriod("week")}
          className={`relative z-10 rounded-xl py-2 text-sm font-semibold transition-colors duration-150 ${
            period === "week" ? "text-bunkr-ink" : "text-bunkr-muted"
          }`}
        >
          Týden
        </button>
        <button
          type="button"
          onClick={() => setPeriod("month")}
          className={`relative z-10 rounded-xl py-2 text-sm font-semibold transition-colors duration-150 ${
            period === "month" ? "text-bunkr-ink" : "text-bunkr-muted"
          }`}
        >
          Měsíc
        </button>
      </div>

      <p className="mb-4 px-1 text-[11px] font-semibold tracking-wider text-bunkr-muted uppercase">
        Přidělené body · {period === "week" ? "Tento týden" : "Tento měsíc"}
      </p>

      <div className="space-y-4 px-1">
        {rows.map(({ member, points }) => {
          const ratio = points === 0 ? 0 : Math.max(0.06, points / maxPoints);
          return (
            <div key={member.id}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium text-bunkr-ink">
                  {member.name}
                  {member.id === userId ? " (ty)" : ""}
                </span>
                <span className="font-semibold text-bunkr-ink">
                  {formatPoints(points)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-bunkr-sand">
                <div
                  className="h-full w-full origin-left rounded-full bg-bunkr-olive transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]"
                  style={{ transform: `scaleX(${ratio})` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-6 px-1 text-xs leading-relaxed text-bunkr-muted">
        Body za úkoly přidělené{" "}
        {period === "week" ? "tento týden" : "tento měsíc"}. Cílem je, aby měl
        každý podobně.
      </p>
    </main>
  );
}
