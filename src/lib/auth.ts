import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWeekStart } from "@/lib/dates";
import type {
  Expense,
  Flat,
  Payment,
  Profile,
  Rule,
  ShoppingItem,
  Task,
} from "@/types/database";

/** Kompletní počáteční stav aplikace načtený jednou při vstupu do bytu. */
export interface InitialFlatData {
  userId: string;
  profile: Profile;
  flat: Flat;
  members: Profile[];
  tasks: Task[];
  shoppingItems: ShoppingItem[];
  expenses: Expense[];
  payments: Payment[];
  rules: Rule[];
}

/**
 * Vrací aktuálně přihlášeného Supabase uživatele, nebo `null`.
 * Deduplikováno v rámci jednoho serverového požadavku přes `React.cache`.
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Ověří přihlášení uživatele, dogeneruje opakované úkoly pro aktuální a příští týden
 * a v jednom paralelním dotazu načte všechna data jeho bytu.
 */
export const getInitialFlatData = cache(async (): Promise<InitialFlatData> => {
  const user = await getAuthUser();
  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile?.flat_id) {
    redirect("/onboarding");
  }

  const flatId = profile.flat_id;

  // Materialize recurring tasks for current & next week before reading tasks
  await Promise.all([
    supabase.rpc("ensure_week_tasks", { p_week_start: getWeekStart(0) }),
    supabase.rpc("ensure_week_tasks", { p_week_start: getWeekStart(1) }),
  ]);

  const [
    { data: flat },
    { data: members },
    { data: tasks },
    { data: shoppingItems },
    { data: expenses },
    { data: payments },
    { data: rules },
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

  if (!flat) {
    redirect("/onboarding");
  }

  return {
    userId: user.id,
    profile,
    flat,
    members: members ?? [profile],
    tasks: (tasks ?? []).filter((t) => !t.skipped),
    shoppingItems: shoppingItems ?? [],
    expenses: expenses ?? [],
    payments: payments ?? [],
    rules: rules ?? [],
  };
});
