"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from "lucide-react";
import { useFlatStore } from "@/context/flat-store";
import { AppLink, useAppRouter } from "@/context/router";
import {
  createMemberNameMap,
  formatPoints,
  formatWeekLabel,
  getWeekStart,
} from "@/lib/dates";
import {
  AlertBanner,
  CheckCircle,
  EmptyState,
  SheetModal,
  TabHeader,
} from "@/components/ui";
import type { TaskRecurrence } from "@/types/database";

/**
 * Obrazovka týdenního plánu úkolů s okamžitým přepínáním týdnů a odškrtáváním.
 */
export function TasksView() {
  const { userId, members, tasks, toggleTask, createTask, deleteTask } =
    useFlatStore();
  const { searchParams, navigate } = useAppRouter();

  const parsedWeek = Number.parseInt(searchParams.get("week") ?? "0", 10);
  const weekOffset = Number.isNaN(parsedWeek) ? 0 : parsedWeek;
  const weekStart = getWeekStart(weekOffset);
  const weekLabel = formatWeekLabel(weekOffset, weekStart);

  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const memberNameById = useMemo(() => createMemberNameMap(members), [members]);

  const weekTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.week_start === weekStart)
        .sort((a, b) => Number(b.completed) - Number(a.completed)),
    [tasks, weekStart]
  );

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const res = await createTask({
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      points: Number(formData.get("points") ?? 3),
      recurrence: String(formData.get("recurrence") ?? "weekly") as TaskRecurrence,
      assigneeId: String(formData.get("assignee_id") ?? "") || null,
      weekStart,
    });

    setSubmitting(false);
    if (res.error) setError(res.error);
    else setShowAdd(false);
  };

  return (
    <main className="flex min-h-[calc(100dvh-5.5rem)] flex-col justify-between px-4 pt-6 pb-4">
      <div>
        <TabHeader
          title="Úkoly"
          action={
            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowAdd(true);
              }}
              aria-label="Přidat úkol"
              className="bunkr-press flex h-9 w-9 items-center justify-center rounded-full bg-bunkr-sand text-bunkr-olive hover:bg-bunkr-sand-hover"
            >
              <Plus className="h-5 w-5" strokeWidth={2.2} />
            </button>
          }
        />

        <div className="mb-4 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => navigate(`/tasks?week=${weekOffset - 1}`, { replace: true })}
            aria-label="Předchozí týden"
            className="bunkr-press rounded-lg p-1.5 text-bunkr-ink hover:bg-bunkr-sand/60"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-[15px] font-semibold text-bunkr-ink">
            {weekLabel}
          </span>
          <button
            type="button"
            onClick={() => navigate(`/tasks?week=${weekOffset + 1}`, { replace: true })}
            aria-label="Další týden"
            className="bunkr-press rounded-lg p-1.5 text-bunkr-ink hover:bg-bunkr-sand/60"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {weekTasks.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-7 w-7" strokeWidth={1.8} />}
            title="Zatím žádné úkoly"
            description="Přidej první úkol tlačítkem + nahoře nebo naplánuj úkoly na příští týden."
          />
        ) : (
          <>
            <ul key={weekStart} className="space-y-2.5">
              {weekTasks.map((task, idx) => {
                const isMine = task.assignee_id === userId;
                const assigneeName = task.assignee_id
                  ? memberNameById[task.assignee_id] ?? "Člen"
                  : "Nikdo si nevzal";

                return (
                  <li
                    key={task.id}
                    style={{ animationDelay: `${Math.min(idx, 5) * 30}ms` }}
                    className="bunkr-row-card animate-item-enter flex items-center justify-between px-4 py-3.5"
                  >
                    <button
                      type="button"
                      disabled={!isMine}
                      onClick={() => void toggleTask(task.id)}
                      className={`flex flex-1 items-center gap-3.5 text-left ${
                        isMine ? "bunkr-press cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <CheckCircle checked={task.completed} interactive={isMine} />
                      <div className="min-w-0">
                        <p
                          className={`truncate text-[15px] leading-snug transition-colors duration-150 ${
                            task.completed ? "text-bunkr-muted" : "text-bunkr-ink"
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-bunkr-muted">
                          {assigneeName}
                        </p>
                      </div>
                    </button>

                    <div className="ml-3 flex shrink-0 items-center gap-2">
                      <span className="text-sm text-bunkr-muted">
                        {formatPoints(task.points)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteTask(task.id)}
                        aria-label={`Smazat úkol ${task.title}`}
                        className="bunkr-press rounded-lg p-1 text-bunkr-muted/50 hover:bg-bunkr-danger/10 hover:text-bunkr-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="mt-3 px-1 text-xs text-bunkr-muted">
              Odškrtnout můžeš jen své úkoly.
            </p>
          </>
        )}
      </div>

      <div className="mt-6 space-y-2.5 pt-2">
        <AppLink href="/tasks/plan" className="bunkr-btn-primary w-full">
          Naplánovat příští týden
        </AppLink>
        <AppLink href="/tasks/points" className="bunkr-btn-secondary w-full">
          Přehled bodů
        </AppLink>
      </div>

      <SheetModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Přidat úkol"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Název úkolu
            </label>
            <input
              name="title"
              type="text"
              required
              autoFocus
              placeholder="např. Umýt koupelnu"
              className="bunkr-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Popis (nepovinné)
            </label>
            <input
              name="description"
              type="text"
              placeholder="Vana, umyvadlo a zrcadlo"
              className="bunkr-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
            <div>
              <label className="mb-1 block text-xs font-medium text-bunkr-muted">
                Opakování
              </label>
              <select
                name="recurrence"
                defaultValue="weekly"
                className="bunkr-input"
              >
                <option value="weekly">Týdně</option>
                <option value="once">Jednorázově</option>
                <option value="monthly">Měsíčně</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-bunkr-muted">
              Přiřadit členovi
            </label>
            <select name="assignee_id" defaultValue="" className="bunkr-input">
              <option value="">Nikdo (volný k výběru)</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.id === userId ? "(ty)" : ""}
                </option>
              ))}
            </select>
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
    </main>
  );
}
