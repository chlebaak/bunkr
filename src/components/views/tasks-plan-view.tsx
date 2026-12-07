"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, Copy, Plus } from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { useAppRouter } from "@/context/router";
import {
  createMemberNameMap,
  formatDecimalPoints,
  formatPoints,
  getWeekStart,
} from "@/lib/dates";
import { AlertBanner, SheetModal, SubpageHeader } from "@/components/ui";
import type { Task } from "@/types/database";

/**
 * Obrazovka výběru a rozebírání úkolů na příští týden.
 */
export function TasksPlanView() {
  const { userId, members, tasks, createTask, saveWeekPlan, copyWeeklyTasks } =
    useFlatStore();
  const { navigate } = useAppRouter();

  const currentWeekStart = getWeekStart(0);
  const nextWeekStart = getWeekStart(1);

  const nextWeekTasks = useMemo(
    () => tasks.filter((t) => t.week_start === nextWeekStart),
    [nextWeekStart, tasks]
  );

  const hasCurrentWeekRecurring = useMemo(
    () =>
      tasks.some(
        (t) => t.week_start === currentWeekStart && t.recurrence === "weekly"
      ),
    [currentWeekStart, tasks]
  );

  const [draft, setDraft] = useState<Record<string, string | null>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const memberNameById = useMemo(() => createMemberNameMap(members), [members]);

  const getAssignee = (task: Task): string | null =>
    task.id in draft ? draft[task.id] : task.assignee_id;

  const toggleClaim = (task: Task) => {
    const current = getAssignee(task);
    if (current && current !== userId) return;

    setDraft((prev) => ({
      ...prev,
      [task.id]: current === userId ? null : userId,
    }));
  };

  const totalPoints = nextWeekTasks.reduce((sum, t) => sum + t.points, 0);
  const myPoints = nextWeekTasks.reduce(
    (sum, t) => (getAssignee(t) === userId ? sum + t.points : sum),
    0
  );
  const avgPerPerson = members.length > 0 ? totalPoints / members.length : 0;

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const changed = nextWeekTasks
      .filter((t) => getAssignee(t) !== t.assignee_id)
      .map((t) => ({ taskId: t.id, assigneeId: getAssignee(t) }));

    const res = await saveWeekPlan(changed);
    setSaving(false);

    if (res.error) setError(res.error);
    else navigate("/tasks?week=1");
  };

  const handleCopy = async () => {
    setSaving(true);
    setError(null);
    const res = await copyWeeklyTasks(currentWeekStart, nextWeekStart);
    setSaving(false);
    if (res.error) setError(res.error);
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const res = await createTask({
      title: String(formData.get("title") ?? ""),
      points: Number(formData.get("points") ?? 3),
      recurrence: "weekly",
      assigneeId: null,
      weekStart: nextWeekStart,
    });

    setSaving(false);
    if (res.error) setError(res.error);
    else setShowAdd(false);
  };

  return (
    <main className="flex min-h-[calc(100dvh-5.5rem)] flex-col justify-between px-4 pt-5 pb-4">
      <div>
        <SubpageHeader
          title="Příští týden"
          backHref="/tasks"
          backLabel="Zavřít plánování"
          backIcon="close"
          action={
            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowAdd(true);
              }}
              aria-label="Přidat úkol na příští týden"
              className="bunkr-press flex h-8 w-8 items-center justify-center rounded-full bg-bunkr-sand text-bunkr-olive hover:bg-bunkr-sand-hover"
            >
              <Plus className="h-4 w-4" />
            </button>
          }
        />

        <p className="mb-3 px-1 text-sm font-medium text-bunkr-ink">
          Klepnutím si úkol vezmeš nebo vrátíš
        </p>

        <div className="bunkr-row-card mb-4 space-y-1.5 px-4 py-3.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-bunkr-muted">Tvoje body</span>
            <span className="font-semibold text-bunkr-ink">
              {formatPoints(myPoints)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-bunkr-muted">Průměr na osobu</span>
            <span className="font-semibold text-bunkr-ink">
              {formatDecimalPoints(avgPerPerson)}
            </span>
          </div>
        </div>

        {error ? (
          <div className="mb-4">
            <AlertBanner message={error} />
          </div>
        ) : null}

        {nextWeekTasks.length === 0 ? (
          <div className="bunkr-card animate-item-enter p-6 text-center">
            <p className="text-sm font-medium text-bunkr-ink">
              Na příští týden zatím nejsou žádné úkoly.
            </p>
            <p className="mt-1 text-xs text-bunkr-muted">
              Zkopíruj opakované úkoly z tohoto týdne, nebo přidej nové tlačítkem +.
            </p>
            {hasCurrentWeekRecurring ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleCopy()}
                className="bunkr-btn-secondary mt-4 px-4 py-2.5 text-sm"
              >
                <Copy className="h-4 w-4" />
                Zkopírovat týdenní úkoly
              </button>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-2.5">
            {nextWeekTasks.map((task, idx) => {
              const assignee = getAssignee(task);
              const isMine = assignee === userId;
              const isTakenByOther = Boolean(assignee && assignee !== userId);

              return (
                <li
                  key={task.id}
                  style={{ animationDelay: `${Math.min(idx, 5) * 30}ms` }}
                  className="animate-item-enter"
                >
                  <button
                    type="button"
                    disabled={isTakenByOther}
                    onClick={() => toggleClaim(task)}
                    className={`flex w-full items-center justify-between rounded-2xl px-4 py-4 text-left transition-[background-color,border-color,transform] duration-150 ${
                      isMine
                        ? "bunkr-press border-[1.5px] border-bunkr-olive bg-bunkr-sand/85"
                        : isTakenByOther
                        ? "bunkr-row-card cursor-default opacity-80"
                        : "bunkr-row-card bunkr-press"
                    }`}
                  >
                    <span className="text-[15px] text-bunkr-ink">
                      {task.title} · {formatPoints(task.points)}
                    </span>

                    {isMine ? (
                      <span className="ml-3 flex shrink-0 items-center gap-1 text-sm font-semibold text-bunkr-olive">
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                        Moje
                      </span>
                    ) : isTakenByOther ? (
                      <span className="ml-3 shrink-0 text-sm text-bunkr-muted">
                        {memberNameById[assignee!] ?? "Člen"}
                      </span>
                    ) : (
                      <span className="ml-3 shrink-0 text-sm font-semibold text-bunkr-olive">
                        + Vzít
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-6 pt-2">
        <button
          type="button"
          disabled={saving || nextWeekTasks.length === 0}
          onClick={() => void handleSave()}
          className="bunkr-btn-primary w-full"
        >
          {saving ? "Ukládám plán..." : "Uložit plán"}
        </button>
      </div>

      <SheetModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Nový úkol na příští týden"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Název úkolu
            </label>
            <input
              name="title"
              required
              autoFocus
              placeholder="např. Vysát chodbu"
              className="bunkr-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Body (1–50)
            </label>
            <input
              name="points"
              type="number"
              min={1}
              max={50}
              defaultValue={3}
              required
              className="bunkr-input"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bunkr-btn-primary w-full py-3 text-sm"
          >
            Přidat úkol
          </button>
        </form>
      </SheetModal>
    </main>
  );
}
