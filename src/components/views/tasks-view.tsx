"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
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
import type { Task, TaskRecurrence } from "@/types/database";

type TaskFilter = "all" | "mine" | "free";

const RECURRENCE_LABELS: Record<TaskRecurrence, string> = {
  once: "Jednorázový",
  weekly: "Každý týden",
  monthly: "Každý měsíc",
};

/**
 * Obrazovka týdenního plánu úkolů s filtry, přímým nabíráním volných úkolů,
 * automatickým opakováním a bezpečným detailem/úpravou úkolu.
 */
export function TasksView() {
  const {
    userId,
    members,
    tasks,
    ensureWeekTasks,
    toggleTask,
    claimTask,
    unclaimTask,
    createTask,
    updateTask,
    deleteTask,
  } = useFlatStore();
  const { searchParams, navigate } = useAppRouter();

  const parsedWeek = Number.parseInt(searchParams.get("week") ?? "0", 10);
  const weekOffset = Number.isNaN(parsedWeek) ? 0 : parsedWeek;
  const weekStart = getWeekStart(weekOffset);
  const weekLabel = formatWeekLabel(weekOffset, weekStart);

  const [filter, setFilter] = useState<TaskFilter>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Automatické dogenerování opakovaných úkolů při otevření aktuálního či budoucího týdne
  useEffect(() => {
    if (weekOffset >= 0) {
      void ensureWeekTasks(weekStart);
    }
  }, [ensureWeekTasks, weekOffset, weekStart]);

  const memberNameById = useMemo(() => createMemberNameMap(members), [members]);

  const weekTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.skipped && t.week_start === weekStart)
        .sort((a, b) => Number(a.completed) - Number(b.completed)),
    [tasks, weekStart]
  );

  const freeCount = useMemo(
    () => weekTasks.filter((t) => !t.assignee_id).length,
    [weekTasks]
  );

  const filteredTasks = useMemo(() => {
    if (filter === "mine") {
      return weekTasks.filter((t) => t.assignee_id === userId);
    }
    if (filter === "free") {
      return weekTasks.filter((t) => !t.assignee_id);
    }
    return weekTasks;
  }, [filter, userId, weekTasks]);

  const activeTask: Task | null = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [activeTaskId, tasks]
  );

  const openTaskDetail = (taskId: string) => {
    setError(null);
    setIsEditing(false);
    setConfirmDelete(false);
    setActiveTaskId(taskId);
  };

  const closeTaskDetail = () => {
    setActiveTaskId(null);
    setIsEditing(false);
    setConfirmDelete(false);
    setError(null);
  };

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

  const handleUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeTask) return;
    setError(null);
    setSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const res = await updateTask(activeTask.id, {
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      points: Number(formData.get("points") ?? activeTask.points),
      assigneeId: String(formData.get("assignee_id") ?? "") || null,
    });

    setSubmitting(false);
    if (res.error) setError(res.error);
    else setIsEditing(false);
  };

  const handleDelete = async (scope: "single" | "series") => {
    if (!activeTask) return;
    setSubmitting(true);
    const res = await deleteTask(activeTask.id, scope);
    setSubmitting(false);
    if (res.error) setError(res.error);
    else closeTaskDetail();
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

        <div className="mb-3 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() =>
              navigate(`/tasks?week=${weekOffset - 1}`, { replace: true })
            }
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
            onClick={() =>
              navigate(`/tasks?week=${weekOffset + 1}`, { replace: true })
            }
            aria-label="Další týden"
            className="bunkr-press rounded-lg p-1.5 text-bunkr-ink hover:bg-bunkr-sand/60"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Rychlé filtry */}
        <div className="mb-4 flex gap-2 px-0.5">
          {(
            [
              { id: "all", label: "Všechny" },
              { id: "mine", label: "Moje" },
              {
                id: "free",
                label: freeCount > 0 ? `Volné (${freeCount})` : "Volné",
              },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`bunkr-press rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-bunkr-olive text-white"
                    : "bg-bunkr-sand/75 text-bunkr-olive hover:bg-bunkr-sand"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {filteredTasks.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-7 w-7" strokeWidth={1.8} />}
            title={
              filter === "mine"
                ? "Nemáš žádné úkoly"
                : filter === "free"
                ? "Všechny úkoly jsou rozebrané"
                : "Zatím žádné úkoly"
            }
            description={
              filter === "mine"
                ? "Vezmi si volný úkol nebo naplánuj příští týden."
                : filter === "free"
                ? "Skvělá práce — každý úkol tento týden už má svého člověka."
                : "Přidej první úkol tlačítkem + nahoře. Týdenní úkoly se pak samy propíšou do dalších týdnů."
            }
          />
        ) : (
          <>
            <ul key={`${weekStart}-${filter}`} className="space-y-2.5">
              {filteredTasks.map((task, idx) => {
                const isMine = task.assignee_id === userId;
                const isFree = !task.assignee_id;
                const assigneeName = task.assignee_id
                  ? memberNameById[task.assignee_id] ?? "Člen"
                  : "Volný úkol";

                return (
                  <li
                    key={task.id}
                    style={{ animationDelay: `${Math.min(idx, 5) * 30}ms` }}
                    className="bunkr-row-card animate-item-enter flex items-center gap-3 px-4 py-3.5"
                  >
                    <button
                      type="button"
                      disabled={!isMine}
                      onClick={() => void toggleTask(task.id)}
                      aria-label={
                        isMine
                          ? task.completed
                            ? `Zrušit splnění úkolu ${task.title}`
                            : `Splnit úkol ${task.title}`
                          : task.title
                      }
                      className={isMine ? "bunkr-press shrink-0" : "shrink-0 cursor-default"}
                    >
                      <CheckCircle checked={task.completed} interactive={isMine} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openTaskDetail(task.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p
                        className={`truncate text-[15px] leading-snug transition-colors duration-150 ${
                          task.completed
                            ? "text-bunkr-muted line-through"
                            : "font-medium text-bunkr-ink"
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-bunkr-muted">
                        <span>{assigneeName}</span>
                        {task.recurrence !== "once" ? (
                          <span className="inline-flex items-center gap-0.5 text-bunkr-olive/80">
                            · <Repeat className="h-3 w-3" />
                          </span>
                        ) : null}
                      </p>
                    </button>

                    {isFree ? (
                      <button
                        type="button"
                        onClick={() => void claimTask(task.id)}
                        className="bunkr-press shrink-0 rounded-xl bg-bunkr-sand px-3 py-1.5 text-xs font-semibold text-bunkr-olive hover:bg-bunkr-sand-hover"
                      >
                        + Vzít · {task.points} b.
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openTaskDetail(task.id)}
                        className="shrink-0 text-sm text-bunkr-muted"
                      >
                        {formatPoints(task.points)}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            <p className="mt-3 px-1 text-xs text-bunkr-muted">
              Odškrtnout můžeš své úkoly. Klepnutím na název zobrazíš detail nebo úpravu.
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

      {/* Modal: Přidat úkol */}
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

      {/* Modal: Detail / Úprava / Bezpečné smazání úkolu */}
      <SheetModal
        open={Boolean(activeTask)}
        onClose={closeTaskDetail}
        title={isEditing ? "Upravit úkol" : activeTask?.title ?? "Detail úkolu"}
      >
        {activeTask ? (
          isEditing ? (
            <form onSubmit={handleUpdate} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-bunkr-muted">
                  Název úkolu
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={activeTask.title}
                  className="bunkr-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-bunkr-muted">
                  Popis
                </label>
                <input
                  name="description"
                  type="text"
                  defaultValue={activeTask.description ?? ""}
                  placeholder="Nepovinné"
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
                    required
                    defaultValue={activeTask.points}
                    className="bunkr-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-bunkr-muted">
                    Přiřazeno
                  </label>
                  <select
                    name="assignee_id"
                    defaultValue={activeTask.assignee_id ?? ""}
                    className="bunkr-input"
                  >
                    <option value="">Volný úkol</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.id === userId ? "(ty)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error ? <AlertBanner message={error} /> : null}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="bunkr-btn-secondary flex-1 py-3 text-sm"
                >
                  Zpět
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
          ) : (
            <div className="space-y-4">
              {activeTask.description ? (
                <p className="rounded-2xl bg-white p-3.5 text-sm leading-relaxed text-bunkr-ink">
                  {activeTask.description}
                </p>
              ) : null}

              <div className="bunkr-row-card divide-y divide-bunkr-border/60 text-sm">
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-bunkr-muted">Odměna</span>
                  <span className="font-semibold text-bunkr-ink">
                    {formatPoints(activeTask.points)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-bunkr-muted">Přiřazeno</span>
                  <span className="font-semibold text-bunkr-ink">
                    {activeTask.assignee_id
                      ? memberNameById[activeTask.assignee_id] ?? "Člen"
                      : "Nikdo (volný)"}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-bunkr-muted">Opakování</span>
                  <span className="font-medium text-bunkr-ink">
                    {RECURRENCE_LABELS[activeTask.recurrence]}
                  </span>
                </div>
              </div>

              {error ? <AlertBanner message={error} /> : null}

              {confirmDelete ? (
                <div className="space-y-2 rounded-2xl bg-bunkr-danger/8 p-4">
                  <p className="text-xs font-medium text-bunkr-danger">
                    {activeTask.template_id
                      ? "Jak chceš tento opakovaný úkol smazat?"
                      : "Opravdu chceš tento úkol smazat?"}
                  </p>
                  {activeTask.template_id ? (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleDelete("single")}
                        className="bunkr-press w-full rounded-xl bg-white py-2.5 text-xs font-semibold text-bunkr-danger shadow-xs"
                      >
                        Smazat jen tento týden
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleDelete("series")}
                        className="bunkr-press w-full rounded-xl bg-bunkr-danger py-2.5 text-xs font-semibold text-white"
                      >
                        Zrušit i budoucí opakování
                      </button>
                    </div>
                  ) : (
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
                        onClick={() => void handleDelete("single")}
                        className="bunkr-press flex-1 rounded-xl bg-bunkr-danger py-2.5 text-xs font-semibold text-white"
                      >
                        Smazat
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {!activeTask.assignee_id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await claimTask(activeTask.id);
                        closeTaskDetail();
                      }}
                      className="bunkr-btn-primary w-full py-3 text-sm"
                    >
                      Vzít si úkol
                    </button>
                  ) : null}

                  {activeTask.assignee_id === userId && !activeTask.completed ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await unclaimTask(activeTask.id);
                        closeTaskDetail();
                      }}
                      className="bunkr-btn-secondary w-full py-3 text-sm"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Vrátit mezi volné
                    </button>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="bunkr-row-card bunkr-press flex items-center justify-center gap-1.5 py-3 text-sm font-semibold text-bunkr-ink"
                    >
                      <Pencil className="h-4 w-4 text-bunkr-olive" />
                      Upravit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="bunkr-row-card bunkr-press flex items-center justify-center gap-1.5 py-3 text-sm font-semibold text-bunkr-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                      Smazat
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        ) : null}
      </SheetModal>
    </main>
  );
}
