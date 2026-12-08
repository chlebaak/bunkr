"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { InitialFlatData } from "@/lib/auth";
import type {
  Expense,
  ExpenseShare,
  Flat,
  Payment,
  Profile,
  Rule,
  ShoppingItem,
  Task,
  TaskRecurrence,
  TaskTemplate,
} from "@/types/database";

/** Výsledek mutační operace v klientském store. */
export interface MutationResult {
  ok?: boolean;
  error?: string;
}

/** Vstup pro vytvoření nového úkolu. */
export interface CreateTaskInput {
  title: string;
  description?: string;
  points: number;
  recurrence: TaskRecurrence;
  assigneeId: string | null;
  weekStart: string;
}

/** Vstup pro úpravu existujícího úkolu. */
export interface UpdateTaskInput {
  title: string;
  description?: string;
  points: number;
  assigneeId: string | null;
}

/** Vstup pro zápis nového společného výdaje. */
export interface AddExpenseInput {
  description: string;
  amount: number;
  paidBy: string;
  splitAmong: string[];
}

/** Vstup pro zápis vyrovnávací platby. */
export interface RecordPaymentInput {
  fromUserId: string;
  toUserId: string;
  amount: number;
}

interface FlatStoreValue extends InitialFlatData {
  /** Obnoví kompletní data bytu na pozadí ze Supabase. */
  refreshAll: () => Promise<void>;
  /** Dogeneruje chybějící opakované úkoly pro daný týden (pondělí `YYYY-MM-DD`). */
  ensureWeekTasks: (weekStart: string) => Promise<void>;
  /** Přepne splnění úkolu (povoleno jen pro vlastní úkoly). */
  toggleTask: (taskId: string) => Promise<MutationResult>;
  /** Přiřadí volný úkol aktuálnímu uživateli. */
  claimTask: (taskId: string) => Promise<MutationResult>;
  /** Vrátí vlastní nesplněný úkol zpět mezi volné. */
  unclaimTask: (taskId: string) => Promise<MutationResult>;
  /** Přidá nový úkol (u týdenního/měsíčního založí i opakovanou šablonu). */
  createTask: (input: CreateTaskInput) => Promise<MutationResult>;
  /** Upraví název, popis, body nebo přiřazení úkolu. */
  updateTask: (
    taskId: string,
    input: UpdateTaskInput
  ) => Promise<MutationResult>;
  /** Smaže úkol pouze pro tento týden (`single`) nebo zruší i budoucí opakování (`series`). */
  deleteTask: (
    taskId: string,
    scope?: "single" | "series"
  ) => Promise<MutationResult>;
  /** Uloží změny v přiřazení úkolů z plánovače týdne. */
  saveWeekPlan: (
    assignments: Array<{ taskId: string; assigneeId: string | null }>
  ) => Promise<MutationResult>;
  /** Přidá položku do nákupního seznamu. */
  addShoppingItem: (
    title: string,
    quantity?: string
  ) => Promise<MutationResult>;
  /** Označí položku jako nakoupenou nebo zpět. */
  toggleShoppingItem: (
    itemId: string,
    bought: boolean
  ) => Promise<MutationResult>;
  /** Smaže položku z nákupního seznamu. */
  deleteShoppingItem: (itemId: string) => Promise<MutationResult>;
  /** Smaže všechny nakoupené položky. */
  clearBoughtItems: () => Promise<MutationResult>;
  /** Zapíše výdaj a rozdělí ho rovnoměrně mezi vybrané členy. */
  addExpense: (input: AddExpenseInput) => Promise<MutationResult>;
  /** Odstraní výdaj (povoleno jen tomu, kdo ho zaplatil, nebo vlastníkovi). */
  deleteExpense: (expenseId: string) => Promise<MutationResult>;
  /** Zaznamená platbu: odesílatel vytváří `pending`, příjemce rovnou `confirmed`. */
  recordPayment: (input: RecordPaymentInput) => Promise<MutationResult>;
  /** Potvrdí čekající platbu (příjemce nebo vlastník). */
  confirmPayment: (paymentId: string) => Promise<MutationResult>;
  /** Zruší, zamítne nebo stornuje platbu podle oprávnění uživatele. */
  deletePayment: (paymentId: string) => Promise<MutationResult>;
  /** Přidá nové pravidlo bytu (vlastník). */
  addRule: (content: string) => Promise<MutationResult>;
  /** Smaže pravidlo bytu (vlastník). */
  deleteRule: (ruleId: string) => Promise<MutationResult>;
  /** Odebere člena z bytu (vlastník). */
  kickMember: (memberId: string) => Promise<MutationResult>;
  /** Aktualizuje zobrazované jméno aktuálního uživatele. */
  updateProfileName: (name: string) => Promise<MutationResult>;
  /** Aktualizuje název a adresu bytu (vlastník). */
  updateFlat: (name: string, address: string) => Promise<MutationResult>;
  /** Opustí byt (běžný člen) a přesměruje na onboarding. */
  leaveFlat: () => Promise<MutationResult>;
  /** Odhlásí uživatele a přesměruje na přihlášení. */
  logout: () => Promise<void>;
}

const FlatStoreContext = createContext<FlatStoreValue | null>(null);

/**
 * Sdílený klientský store pro celý byt: drží data v paměti pro 0ms přepínání záložek,
 * provádí optimistické aktualizace a udržuje živou synchronizaci přes Supabase Realtime.
 */
export function FlatStoreProvider({
  initialData,
  children,
}: {
  initialData: InitialFlatData;
  children: ReactNode;
}) {
  const nextRouter = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { userId } = initialData;

  const [profile, setProfile] = useState<Profile>(initialData.profile);
  const [flat, setFlat] = useState<Flat>(initialData.flat);
  const [members, setMembers] = useState<Profile[]>(initialData.members);
  const [tasks, setTasks] = useState<Task[]>(initialData.tasks);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>(
    initialData.shoppingItems
  );
  const [expenses, setExpenses] = useState<Expense[]>(initialData.expenses);
  const [payments, setPayments] = useState<Payment[]>(initialData.payments);
  const [rules, setRules] = useState<Rule[]>(initialData.rules);

  const lastSyncRef = useRef<number>(0);
  const ensuredWeeksRef = useRef<Set<string>>(new Set());
  const flatId = flat.id;

  const refreshExpenses = useCallback(async () => {
    const { data } = await supabase
      .from("expenses")
      .select("*, expense_shares(*)")
      .eq("flat_id", flatId)
      .order("created_at", { ascending: false })
      .returns<Expense[]>();
    if (data) setExpenses(data);
  }, [flatId, supabase]);

  const refreshAll = useCallback(async () => {
    const [
      { data: nextFlat },
      { data: nextMembers },
      { data: nextTasks },
      { data: nextShopping },
      { data: nextExpenses },
      { data: nextPayments },
      { data: nextRules },
    ] = await Promise.all([
      supabase.from("flats").select("*").eq("id", flatId).single<Flat>(),
      supabase
        .from("profiles")
        .select("*")
        .eq("flat_id", flatId)
        .order("joined_at", { ascending: true })
        .returns<Profile[]>(),
      supabase
        .from("tasks")
        .select("*")
        .eq("flat_id", flatId)
        .order("completed", { ascending: false })
        .order("created_at", { ascending: true })
        .returns<Task[]>(),
      supabase
        .from("shopping_items")
        .select("*")
        .eq("flat_id", flatId)
        .order("bought", { ascending: true })
        .order("created_at", { ascending: false })
        .returns<ShoppingItem[]>(),
      supabase
        .from("expenses")
        .select("*, expense_shares(*)")
        .eq("flat_id", flatId)
        .order("created_at", { ascending: false })
        .returns<Expense[]>(),
      supabase
        .from("payments")
        .select("*")
        .eq("flat_id", flatId)
        .order("created_at", { ascending: false })
        .returns<Payment[]>(),
      supabase
        .from("rules")
        .select("*")
        .eq("flat_id", flatId)
        .order("created_at", { ascending: true })
        .returns<Rule[]>(),
    ]);

    if (nextFlat) setFlat(nextFlat);
    if (nextMembers) {
      setMembers(nextMembers);
      const me = nextMembers.find((m) => m.id === userId);
      if (me) setProfile(me);
    }
    if (nextTasks) setTasks(nextTasks.filter((t) => !t.skipped));
    if (nextShopping) setShoppingItems(nextShopping);
    if (nextExpenses) setExpenses(nextExpenses);
    if (nextPayments) setPayments(nextPayments);
    if (nextRules) setRules(nextRules);
    lastSyncRef.current = Date.now();
  }, [flatId, supabase, userId]);

  const ensureWeekTasks = useCallback(
    async (weekStart: string) => {
      if (ensuredWeeksRef.current.has(weekStart)) return;
      ensuredWeeksRef.current.add(weekStart);

      const { data, error } = await supabase.rpc("ensure_week_tasks", {
        p_week_start: weekStart,
      });

      if (error || !Array.isArray(data) || data.length === 0) return;

      const created = (data as Task[]).filter((t) => !t.skipped);
      if (created.length === 0) return;

      setTasks((prev) => {
        const existing = new Set(prev.map((t) => t.id));
        const additions = created.filter((t) => !existing.has(t.id));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    },
    [supabase]
  );

  // Realtime synchronizace úkolů, nákupů, výdajů a plateb + tichá synchronizace při návratu do okna
  useEffect(() => {
    lastSyncRef.current = Date.now();

    const channel = supabase
      .channel(`flat-sync-${flatId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shopping_items",
          filter: `flat_id=eq.${flatId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as ShoppingItem;
            setShoppingItems((prev) =>
              prev.some((i) => i.id === row.id) ? prev : [row, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as ShoppingItem;
            setShoppingItems((prev) =>
              prev.map((i) => (i.id === row.id ? row : i))
            );
          } else if (payload.eventType === "DELETE") {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setShoppingItems((prev) => prev.filter((i) => i.id !== oldId));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `flat_id=eq.${flatId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as Task;
            if (row.skipped) return;
            setTasks((prev) =>
              prev.some((t) => t.id === row.id) ? prev : [...prev, row]
            );
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as Task;
            if (row.skipped) {
              setTasks((prev) => prev.filter((t) => t.id !== row.id));
            } else {
              setTasks((prev) => prev.map((t) => (t.id === row.id ? row : t)));
            }
          } else if (payload.eventType === "DELETE") {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setTasks((prev) => prev.filter((t) => t.id !== oldId));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
          filter: `flat_id=eq.${flatId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as Payment;
            setPayments((prev) =>
              prev.some((p) => p.id === row.id) ? prev : [row, ...prev]
            );
          } else if (payload.eventType === "UPDATE") {
            const row = payload.new as Payment;
            setPayments((prev) => prev.map((p) => (p.id === row.id ? row : p)));
          } else if (payload.eventType === "DELETE") {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setPayments((prev) => prev.filter((p) => p.id !== oldId));
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expenses",
          filter: `flat_id=eq.${flatId}`,
        },
        () => {
          void refreshExpenses();
        }
      )
      .subscribe();

    const handleVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastSyncRef.current > 30_000
      ) {
        void refreshAll();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      void supabase.removeChannel(channel);
    };
  }, [flatId, refreshAll, refreshExpenses, supabase]);

  // --- ÚKOLY ---

  const toggleTask = useCallback(
    async (taskId: string): Promise<MutationResult> => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target || target.assignee_id !== userId) {
        return { error: "Odškrtnout můžeš jen své úkoly." };
      }

      const nextCompleted = !target.completed;
      const completedAt = nextCompleted ? new Date().toISOString() : null;

      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, completed: nextCompleted, completed_at: completedAt }
            : t
        )
      );

      const { error } = await supabase
        .from("tasks")
        .update({ completed: nextCompleted, completed_at: completedAt })
        .eq("id", taskId);

      if (error) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? target : t)));
        return { error: error.message };
      }
      return { ok: true };
    },
    [supabase, tasks, userId]
  );

  const claimTask = useCallback(
    async (taskId: string): Promise<MutationResult> => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return { error: "Úkol nebyl nalezen." };
      if (target.assignee_id && target.assignee_id !== userId) {
        return { error: "Tento úkol si už vzal někdo jiný." };
      }

      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, assignee_id: userId } : t
        )
      );

      const { error } = await supabase
        .from("tasks")
        .update({ assignee_id: userId })
        .eq("id", taskId)
        .eq("flat_id", flatId);

      if (error) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? target : t)));
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, supabase, tasks, userId]
  );

  const unclaimTask = useCallback(
    async (taskId: string): Promise<MutationResult> => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target || target.assignee_id !== userId) {
        return { error: "Vrátit můžeš jen svůj úkol." };
      }
      if (target.completed) {
        return { error: "Splněný úkol nejde vrátit. Nejdřív ho odškrtni." };
      }

      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, assignee_id: null } : t))
      );

      const { error } = await supabase
        .from("tasks")
        .update({ assignee_id: null })
        .eq("id", taskId)
        .eq("flat_id", flatId);

      if (error) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? target : t)));
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, supabase, tasks, userId]
  );

  const createTask = useCallback(
    async (input: CreateTaskInput): Promise<MutationResult> => {
      const title = input.title.trim();
      if (!title) return { error: "Zadej název úkolu." };

      const description = input.description?.trim() || null;
      const points = Math.min(50, Math.max(1, Math.round(input.points) || 3));
      let templateId: string | null = null;

      if (input.recurrence === "weekly" || input.recurrence === "monthly") {
        const { data: tpl, error: tplError } = await supabase
          .from("task_templates")
          .insert({
            flat_id: flatId,
            title,
            description,
            points,
            recurrence: input.recurrence,
            start_week: input.weekStart,
            active: true,
            created_by: userId,
          })
          .select("*")
          .single<TaskTemplate>();

        if (!tplError && tpl) {
          templateId = tpl.id;
          // Umožní budoucím týdnům dogenerovat nově přidanou šablonu
          ensuredWeeksRef.current.clear();
        }
      }

      const { data, error } = await supabase
        .from("tasks")
        .insert({
          flat_id: flatId,
          template_id: templateId,
          title,
          description,
          points,
          recurrence: input.recurrence,
          assignee_id: input.assigneeId || null,
          week_start: input.weekStart,
          created_by: userId,
        })
        .select("*")
        .single<Task>();

      if (error || !data) {
        return { error: error?.message ?? "Nepodařilo se vytvořit úkol." };
      }

      setTasks((prev) =>
        prev.some((t) => t.id === data.id) ? prev : [...prev, data]
      );
      return { ok: true };
    },
    [flatId, supabase, userId]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      input: UpdateTaskInput
    ): Promise<MutationResult> => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return { error: "Úkol nebyl nalezen." };

      const title = input.title.trim();
      if (!title) return { error: "Název úkolu nesmí být prázdný." };

      const description = input.description?.trim() || null;
      const points = Math.min(50, Math.max(1, Math.round(input.points) || 3));
      const assigneeId = input.assigneeId || null;
      const resetCompletion =
        assigneeId !== target.assignee_id && target.completed;

      const updated: Task = {
        ...target,
        title,
        description,
        points,
        assignee_id: assigneeId,
        completed: resetCompletion ? false : target.completed,
        completed_at: resetCompletion ? null : target.completed_at,
      };

      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));

      const { error } = await supabase
        .from("tasks")
        .update({
          title,
          description,
          points,
          assignee_id: assigneeId,
          completed: updated.completed,
          completed_at: updated.completed_at,
        })
        .eq("id", taskId)
        .eq("flat_id", flatId);

      if (error) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? target : t)));
        return { error: error.message };
      }

      if (target.template_id) {
        await supabase
          .from("task_templates")
          .update({ title, description, points })
          .eq("id", target.template_id)
          .eq("flat_id", flatId);
      }

      return { ok: true };
    },
    [flatId, supabase, tasks]
  );

  const deleteTask = useCallback(
    async (
      taskId: string,
      scope: "single" | "series" = "single"
    ): Promise<MutationResult> => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return { ok: true };

      const snapshot = tasks;

      if (scope === "series" && target.template_id) {
        setTasks((prev) =>
          prev.filter(
            (t) =>
              t.id !== taskId &&
              !(
                t.template_id === target.template_id &&
                t.week_start > target.week_start &&
                !t.completed
              )
          )
        );

        const [tplRes, curRes, futRes] = await Promise.all([
          supabase
            .from("task_templates")
            .update({ active: false })
            .eq("id", target.template_id)
            .eq("flat_id", flatId),
          supabase
            .from("tasks")
            .update({ skipped: true })
            .eq("id", taskId)
            .eq("flat_id", flatId),
          supabase
            .from("tasks")
            .delete()
            .eq("template_id", target.template_id)
            .eq("flat_id", flatId)
            .gt("week_start", target.week_start)
            .eq("completed", false),
        ]);

        const firstErr = tplRes.error ?? curRes.error ?? futRes.error;
        if (firstErr) {
          setTasks(snapshot);
          return { error: firstErr.message };
        }
        return { ok: true };
      }

      setTasks((prev) => prev.filter((t) => t.id !== taskId));

      // Opakovaný úkol označíme jako přeskočený, aby se v tomto týdnu znovu nevygeneroval
      if (target.template_id) {
        const { error } = await supabase
          .from("tasks")
          .update({ skipped: true })
          .eq("id", taskId)
          .eq("flat_id", flatId);

        if (error) {
          setTasks(snapshot);
          return { error: error.message };
        }
        return { ok: true };
      }

      const { error } = await supabase
        .from("tasks")
        .delete()
        .eq("id", taskId)
        .eq("flat_id", flatId);

      if (error) {
        setTasks(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, supabase, tasks]
  );

  const saveWeekPlan = useCallback(
    async (
      assignments: Array<{ taskId: string; assigneeId: string | null }>
    ): Promise<MutationResult> => {
      if (assignments.length === 0) return { ok: true };

      const snapshot = tasks;
      const updateMap = new Map(
        assignments.map((a) => [a.taskId, a.assigneeId])
      );

      setTasks((prev) =>
        prev.map((t) =>
          updateMap.has(t.id)
            ? { ...t, assignee_id: updateMap.get(t.id) ?? null }
            : t
        )
      );

      const results = await Promise.all(
        assignments.map((item) =>
          supabase
            .from("tasks")
            .update({ assignee_id: item.assigneeId })
            .eq("id", item.taskId)
            .eq("flat_id", flatId)
        )
      );

      const firstError = results.find((r) => r.error)?.error;
      if (firstError) {
        setTasks(snapshot);
        return { error: firstError.message };
      }
      return { ok: true };
    },
    [flatId, supabase, tasks]
  );

  // --- NÁKUPY ---

  const addShoppingItem = useCallback(
    async (titleRaw: string, quantityRaw?: string): Promise<MutationResult> => {
      const title = titleRaw.trim();
      if (!title) return { error: "Zadej název položky." };

      const { data, error } = await supabase
        .from("shopping_items")
        .insert({
          flat_id: flatId,
          title,
          quantity: quantityRaw?.trim() || null,
          added_by: userId,
        })
        .select("*")
        .single<ShoppingItem>();

      if (error || !data) {
        return { error: error?.message ?? "Nepodařilo se přidat položku." };
      }

      setShoppingItems((prev) =>
        prev.some((i) => i.id === data.id) ? prev : [data, ...prev]
      );
      return { ok: true };
    },
    [flatId, supabase, userId]
  );

  const toggleShoppingItem = useCallback(
    async (itemId: string, bought: boolean): Promise<MutationResult> => {
      const snapshot = shoppingItems;
      setShoppingItems((prev) =>
        prev.map((i) =>
          i.id === itemId
            ? { ...i, bought, bought_by: bought ? userId : null }
            : i
        )
      );

      const { error } = await supabase
        .from("shopping_items")
        .update({ bought, bought_by: bought ? userId : null })
        .eq("id", itemId)
        .eq("flat_id", flatId);

      if (error) {
        setShoppingItems(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, shoppingItems, supabase, userId]
  );

  const deleteShoppingItem = useCallback(
    async (itemId: string): Promise<MutationResult> => {
      const snapshot = shoppingItems;
      setShoppingItems((prev) => prev.filter((i) => i.id !== itemId));

      const { error } = await supabase
        .from("shopping_items")
        .delete()
        .eq("id", itemId)
        .eq("flat_id", flatId);

      if (error) {
        setShoppingItems(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, shoppingItems, supabase]
  );

  const clearBoughtItems = useCallback(async (): Promise<MutationResult> => {
    const snapshot = shoppingItems;
    setShoppingItems((prev) => prev.filter((i) => !i.bought));

    const { error } = await supabase
      .from("shopping_items")
      .delete()
      .eq("flat_id", flatId)
      .eq("bought", true);

    if (error) {
      setShoppingItems(snapshot);
      return { error: error.message };
    }
    return { ok: true };
  }, [flatId, shoppingItems, supabase]);

  // --- FINANCE ---

  const addExpense = useCallback(
    async (input: AddExpenseInput): Promise<MutationResult> => {
      const description = input.description.trim();
      if (!description) return { error: "Zadej popis výdaje." };
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { error: "Zadej platnou částku větší než 0." };
      }
      if (input.splitAmong.length === 0) {
        return { error: "Vyber alespoň jednoho spolubydlícího pro rozdělení." };
      }

      const roundedAmount = Math.round(input.amount * 100) / 100;
      const { data: expense, error: expError } = await supabase
        .from("expenses")
        .insert({
          flat_id: flatId,
          paid_by: input.paidBy,
          description,
          amount: roundedAmount,
        })
        .select("*")
        .single<Expense>();

      if (expError || !expense) {
        return { error: expError?.message ?? "Nepodařilo se uložit výdaj." };
      }

      const totalCents = Math.round(input.amount * 100);
      const baseCents = Math.floor(totalCents / input.splitAmong.length);
      const remainder = totalCents - baseCents * input.splitAmong.length;

      const sharePayload = input.splitAmong.map((debtorId, index) => ({
        expense_id: expense.id,
        debtor_id: debtorId,
        amount: (baseCents + (index < remainder ? 1 : 0)) / 100,
      }));

      const { data: shares, error: shareError } = await supabase
        .from("expense_shares")
        .insert(sharePayload)
        .select("*")
        .returns<ExpenseShare[]>();

      if (shareError || !shares) {
        await supabase.from("expenses").delete().eq("id", expense.id);
        return { error: shareError?.message ?? "Nepodařilo se uložit podíly." };
      }

      setExpenses((prev) => {
        const filtered = prev.filter((e) => e.id !== expense.id);
        return [{ ...expense, expense_shares: shares }, ...filtered];
      });
      return { ok: true };
    },
    [flatId, supabase]
  );

  const deleteExpense = useCallback(
    async (expenseId: string): Promise<MutationResult> => {
      const target = expenses.find((e) => e.id === expenseId);
      if (!target) return { ok: true };

      if (target.paid_by !== userId && profile.role !== "owner") {
        return {
          error: "Smazat výdaj může jen ten, kdo ho zaplatil, nebo vlastník bytu.",
        };
      }

      const snapshot = expenses;
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));

      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseId)
        .eq("flat_id", flatId);

      if (error) {
        setExpenses(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [expenses, flatId, profile.role, supabase, userId]
  );

  const recordPayment = useCallback(
    async (input: RecordPaymentInput): Promise<MutationResult> => {
      if (!input.fromUserId || !input.toUserId || input.fromUserId === input.toUserId) {
        return { error: "Vyber platného spolubydlícího." };
      }
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        return { error: "Zadej částku větší než 0." };
      }

      const isCreditorRecording = input.toUserId === userId;
      const status = isCreditorRecording ? "confirmed" : "pending";

      const { data, error } = await supabase
        .from("payments")
        .insert({
          flat_id: flatId,
          from_user_id: input.fromUserId,
          to_user_id: input.toUserId,
          amount: Math.round(input.amount * 100) / 100,
          status,
        })
        .select("*")
        .single<Payment>();

      if (error || !data) {
        return { error: error?.message ?? "Nepodařilo se uložit platbu." };
      }

      setPayments((prev) =>
        prev.some((p) => p.id === data.id) ? prev : [data, ...prev]
      );
      return { ok: true };
    },
    [flatId, supabase, userId]
  );

  const confirmPayment = useCallback(
    async (paymentId: string): Promise<MutationResult> => {
      const target = payments.find((p) => p.id === paymentId);
      if (!target) return { ok: true };

      if (target.to_user_id !== userId && profile.role !== "owner") {
        return { error: "Platbu může potvrdit pouze příjemce nebo vlastník bytu." };
      }

      setPayments((prev) =>
        prev.map((p) =>
          p.id === paymentId ? { ...p, status: "confirmed" } : p
        )
      );

      const { error } = await supabase
        .from("payments")
        .update({ status: "confirmed" })
        .eq("id", paymentId)
        .eq("flat_id", flatId);

      if (error) {
        setPayments((prev) =>
          prev.map((p) => (p.id === paymentId ? target : p))
        );
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, payments, profile.role, supabase, userId]
  );

  const deletePayment = useCallback(
    async (paymentId: string): Promise<MutationResult> => {
      const target = payments.find((p) => p.id === paymentId);
      if (!target) return { ok: true };

      const canDelete =
        target.to_user_id === userId ||
        profile.role === "owner" ||
        (target.from_user_id === userId && target.status === "pending");

      if (!canDelete) {
        return { error: "Nemáš oprávnění smazat tuto platbu." };
      }

      const snapshot = payments;
      setPayments((prev) => prev.filter((p) => p.id !== paymentId));

      const { error } = await supabase
        .from("payments")
        .delete()
        .eq("id", paymentId)
        .eq("flat_id", flatId);

      if (error) {
        setPayments(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, payments, profile.role, supabase, userId]
  );

  // --- VÍCE (PRAVIDLA, ČLENOVÉ, PROFIL, BYT) ---

  const addRule = useCallback(
    async (contentRaw: string): Promise<MutationResult> => {
      if (profile.role !== "owner") {
        return { error: "Pravidla může upravovat jen vlastník bytu." };
      }
      const content = contentRaw.trim();
      if (!content) return { error: "Zadej text pravidla." };

      const { data, error } = await supabase
        .from("rules")
        .insert({ flat_id: flatId, content, created_by: userId })
        .select("*")
        .single<Rule>();

      if (error || !data) {
        return { error: error?.message ?? "Nepodařilo se přidat pravidlo." };
      }

      setRules((prev) => [...prev, data]);
      return { ok: true };
    },
    [flatId, profile.role, supabase, userId]
  );

  const deleteRule = useCallback(
    async (ruleId: string): Promise<MutationResult> => {
      if (profile.role !== "owner") {
        return { error: "Pravidla může mazat jen vlastník bytu." };
      }
      const snapshot = rules;
      setRules((prev) => prev.filter((r) => r.id !== ruleId));

      const { error } = await supabase
        .from("rules")
        .delete()
        .eq("id", ruleId)
        .eq("flat_id", flatId);

      if (error) {
        setRules(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [flatId, profile.role, rules, supabase]
  );

  const kickMember = useCallback(
    async (memberId: string): Promise<MutationResult> => {
      if (profile.role !== "owner") {
        return { error: "Odebírat členy může jen vlastník bytu." };
      }
      const snapshot = members;
      setMembers((prev) => prev.filter((m) => m.id !== memberId));

      const { error } = await supabase.rpc("kick_member", {
        p_member_id: memberId,
      });

      if (error) {
        setMembers(snapshot);
        return { error: error.message };
      }
      return { ok: true };
    },
    [members, profile.role, supabase]
  );

  const updateProfileName = useCallback(
    async (nameRaw: string): Promise<MutationResult> => {
      const name = nameRaw.trim();
      if (!name) return { error: "Jméno nesmí být prázdné." };

      const prevProfile = profile;
      const prevMembers = members;

      setProfile((p) => ({ ...p, name }));
      setMembers((list) =>
        list.map((m) => (m.id === userId ? { ...m, name } : m))
      );

      const { error } = await supabase
        .from("profiles")
        .update({ name })
        .eq("id", userId);

      if (error) {
        setProfile(prevProfile);
        setMembers(prevMembers);
        return { error: error.message };
      }
      return { ok: true };
    },
    [members, profile, supabase, userId]
  );

  const updateFlat = useCallback(
    async (nameRaw: string, addressRaw: string): Promise<MutationResult> => {
      if (profile.role !== "owner") {
        return { error: "Nastavení bytu může měnit jen vlastník." };
      }
      const name = nameRaw.trim();
      const address = addressRaw.trim() || null;
      if (!name) return { error: "Název bytu nesmí být prázdný." };

      const prevFlat = flat;
      setFlat((f) => ({ ...f, name, address }));

      const { error } = await supabase
        .from("flats")
        .update({ name, address })
        .eq("id", flatId);

      if (error) {
        setFlat(prevFlat);
        return { error: error.message };
      }
      return { ok: true };
    },
    [flat, flatId, profile.role, supabase]
  );

  const leaveFlat = useCallback(async (): Promise<MutationResult> => {
    const { error } = await supabase.rpc("leave_flat");
    if (error) return { error: error.message };
    nextRouter.replace("/onboarding");
    nextRouter.refresh();
    return { ok: true };
  }, [nextRouter, supabase]);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    nextRouter.replace("/login");
    nextRouter.refresh();
  }, [nextRouter, supabase]);

  const value = useMemo<FlatStoreValue>(
    () => ({
      userId,
      profile,
      flat,
      members,
      tasks,
      shoppingItems,
      expenses,
      payments,
      rules,
      refreshAll,
      ensureWeekTasks,
      toggleTask,
      claimTask,
      unclaimTask,
      createTask,
      updateTask,
      deleteTask,
      saveWeekPlan,
      addShoppingItem,
      toggleShoppingItem,
      deleteShoppingItem,
      clearBoughtItems,
      addExpense,
      deleteExpense,
      recordPayment,
      confirmPayment,
      deletePayment,
      addRule,
      deleteRule,
      kickMember,
      updateProfileName,
      updateFlat,
      leaveFlat,
      logout,
    }),
    [
      userId,
      profile,
      flat,
      members,
      tasks,
      shoppingItems,
      expenses,
      payments,
      rules,
      refreshAll,
      ensureWeekTasks,
      toggleTask,
      claimTask,
      unclaimTask,
      createTask,
      updateTask,
      deleteTask,
      saveWeekPlan,
      addShoppingItem,
      toggleShoppingItem,
      deleteShoppingItem,
      clearBoughtItems,
      addExpense,
      deleteExpense,
      recordPayment,
      confirmPayment,
      deletePayment,
      addRule,
      deleteRule,
      kickMember,
      updateProfileName,
      updateFlat,
      leaveFlat,
      logout,
    ]
  );

  return (
    <FlatStoreContext.Provider value={value}>
      {children}
    </FlatStoreContext.Provider>
  );
}

/**
 * Hook pro přístup ke sdílenému stavu bytu a mutačním akcím.
 */
export function useFlatStore(): FlatStoreValue {
  const ctx = useContext(FlatStoreContext);
  if (!ctx) {
    throw new Error("useFlatStore must be used inside FlatStoreProvider.");
  }
  return ctx;
}
