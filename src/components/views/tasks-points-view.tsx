"use client";

import { useMemo, useState } from "react";
import { useFlatStore } from "@/context/flat-store";
import {
  formatPoints,
  getMonthRange,
  getWeekStart,
  pluralizeCs,
} from "@/lib/dates";
import { SubpageHeader } from "@/components/ui";

type PointsPeriod = "week" | "month" | "all";

interface MemberScore {
  completedPoints: number;
  assignedPoints: number;
  completedTasks: number;
  assignedTasks: number;
}

const PERIOD_META: Record<
  PointsPeriod,
  { index: number; label: string; heading: string }
> = {
  week: { index: 0, label: "Týden", heading: "Tento týden" },
  month: { index: 1, label: "Měsíc", heading: "Tento měsíc" },
  all: { index: 2, label: "Celkem", heading: "Za celou dobu" },
};

/**
 * Statistika splněných a přidělených bodů členů bytu s dvouvrstvým progress barem.
 * Body se započítávají až po splnění úkolu (při odkliknutí se ihned odečtou).
 */
export function TasksPointsView() {
  const { userId, members, tasks } = useFlatStore();
  const [period, setPeriod] = useState<PointsPeriod>("week");

  const currentWeek = getWeekStart(0);
  const { start: monthStart, end: monthEnd } = getMonthRange();

  const scoreByMember = useMemo(() => {
    const map: Record<string, MemberScore> = {};
    for (const m of members) {
      map[m.id] = {
        completedPoints: 0,
        assignedPoints: 0,
        completedTasks: 0,
        assignedTasks: 0,
      };
    }

    for (const task of tasks) {
      if (task.skipped || !task.assignee_id) continue;

      const inPeriod =
        period === "all" ||
        (period === "week" && task.week_start === currentWeek) ||
        (period === "month" &&
          task.week_start >= monthStart &&
          task.week_start <= monthEnd);

      if (!inPeriod) continue;

      const entry = map[task.assignee_id];
      if (!entry) continue;

      entry.assignedPoints += task.points;
      entry.assignedTasks += 1;
      if (task.completed) {
        entry.completedPoints += task.points;
        entry.completedTasks += 1;
      }
    }

    return map;
  }, [currentWeek, members, monthEnd, monthStart, period, tasks]);

  const rows = useMemo(
    () =>
      members
        .map((member) => ({
          member,
          score: scoreByMember[member.id] ?? {
            completedPoints: 0,
            assignedPoints: 0,
            completedTasks: 0,
            assignedTasks: 0,
          },
        }))
        .sort(
          (a, b) =>
            b.score.completedPoints - a.score.completedPoints ||
            b.score.assignedPoints - a.score.assignedPoints
        ),
    [members, scoreByMember]
  );

  const scaleMax = Math.max(
    1,
    ...rows.map((r) => Math.max(r.score.completedPoints, r.score.assignedPoints))
  );

  return (
    <main className="px-4 pt-5 pb-6">
      <SubpageHeader title="Přehled bodů" backHref="/tasks" />

      <div className="relative mb-6 grid grid-cols-3 rounded-2xl bg-bunkr-sand/60 p-1">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-white shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
          style={{
            transform: `translateX(${PERIOD_META[period].index * 100}%)`,
          }}
        />
        {(["week", "month", "all"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setPeriod(key)}
            className={`relative z-10 rounded-xl py-2 text-sm font-semibold transition-colors duration-150 ${
              period === key ? "text-bunkr-ink" : "text-bunkr-muted"
            }`}
          >
            {PERIOD_META[key].label}
          </button>
        ))}
      </div>

      <p className="mb-4 px-1 text-[11px] font-semibold tracking-wider text-bunkr-muted uppercase">
        Splněné body · {PERIOD_META[period].heading}
      </p>

      <div className="bunkr-card space-y-5 p-5">
        {rows.map(({ member, score }) => {
          const assignedRatio =
            score.assignedPoints === 0
              ? 0
              : Math.max(0.05, score.assignedPoints / scaleMax);
          const completedRatio =
            score.completedPoints === 0
              ? 0
              : Math.max(0.05, score.completedPoints / scaleMax);

          return (
            <div key={member.id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <span className="font-semibold text-bunkr-ink">
                    {member.name}
                    {member.id === userId ? " (ty)" : ""}
                  </span>
                  <span className="ml-2 text-xs text-bunkr-muted">
                    {score.completedTasks}/{pluralizeCs(score.assignedTasks, "úkol", "úkoly", "úkolů")}
                  </span>
                </div>
                <span className="shrink-0 text-sm">
                  <strong className="font-bold text-bunkr-olive">
                    {score.completedPoints}
                  </strong>
                  <span className="text-xs text-bunkr-muted">
                    {" "}
                    / {formatPoints(score.assignedPoints)}
                  </span>
                </span>
              </div>

              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-bunkr-sand/70">
                <div
                  className="absolute inset-0 origin-left rounded-full bg-bunkr-olive/25 transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]"
                  style={{ transform: `scaleX(${assignedRatio})` }}
                />
                <div
                  className="absolute inset-0 origin-left rounded-full bg-bunkr-olive transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]"
                  style={{ transform: `scaleX(${completedRatio})` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 px-1 text-xs leading-relaxed text-bunkr-muted">
        Tmavý pruh ukazuje body za splněné úkoly, světlejší pruh celkem
        přidělené body. Odškrtnutím nebo zrušením splnění se body okamžitě
        přepočítají.
      </p>
    </main>
  );
}
