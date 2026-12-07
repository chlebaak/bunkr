/** Role člena v rámci bytu. */
export type MemberRole = "owner" | "member";

/** Interval opakování domácího úkolu. */
export type TaskRecurrence = "once" | "weekly" | "monthly";

/** Záznam sdíleného bytu. */
export interface Flat {
  id: string;
  name: string;
  address: string | null;
  invite_code: string;
  created_at: string;
}

/** Profil uživatele navázaný na `auth.users` a aktuální byt. */
export interface Profile {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  flat_id: string | null;
  role: MemberRole;
  joined_at: string;
  created_at: string;
}

/** Domácí úkol přiřazený k vybranému týdnu. */
export interface Task {
  id: string;
  flat_id: string;
  assignee_id: string | null;
  title: string;
  description: string | null;
  points: number;
  week_start: string;
  recurrence: TaskRecurrence;
  completed: boolean;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
}

/** Položka společného nákupního seznamu. */
export interface ShoppingItem {
  id: string;
  flat_id: string;
  title: string;
  quantity: string | null;
  bought: boolean;
  added_by: string | null;
  bought_by: string | null;
  created_at: string;
}

/** Podíl konkrétního spolubydlícího na společném výdaji. */
export interface ExpenseShare {
  id: string;
  expense_id: string;
  debtor_id: string;
  amount: number;
}

/** Společný výdaj zapsaný jedním ze spolubydlících. */
export interface Expense {
  id: string;
  flat_id: string;
  paid_by: string;
  description: string;
  amount: number;
  expense_date: string;
  created_at: string;
  expense_shares?: ExpenseShare[];
}

/** Zaznamenaná vyrovnávací platba mezi dvěma členy bytu. */
export interface Payment {
  id: string;
  flat_id: string;
  from_user_id: string;
  to_user_id: string;
  amount: number;
  created_at: string;
}

/** Textové pravidlo společného soužití v bytě. */
export interface Rule {
  id: string;
  flat_id: string;
  content: string;
  created_by: string | null;
  created_at: string;
}
