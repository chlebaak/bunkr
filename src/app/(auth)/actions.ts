"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Stav vrácený ze serverových akcí pro autentizaci a onboarding. */
export interface ActionState {
  error?: string;
  inviteCode?: string;
  flatName?: string;
}

/**
 * Validuje relativní cílovou cestu po přihlášení, aby se zabránilo open-redirect útokům.
 */
function safeNextPath(nextRaw: string | null | undefined): string {
  if (!nextRaw || !nextRaw.startsWith("/") || nextRaw.startsWith("//")) {
    return "/";
  }
  return nextRaw;
}

/**
 * Přihlásí uživatele e-mailem a heslem přes Supabase Auth.
 */
export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeNextPath(String(formData.get("next") ?? ""));

  if (!email || !password) {
    return { error: "Vyplň e-mail a heslo." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "Neplatný e-mail nebo heslo." };
  }

  revalidatePath("/", "layout");
  redirect(nextPath);
}

/**
 * Vytvoří nový uživatelský účet a přesměruje na onboarding nebo na pozvánkovou URL.
 */
export async function registerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeNextPath(String(formData.get("next") ?? ""));

  if (!name) return { error: "Zadej prosím své jméno." };
  if (!email) return { error: "Zadej prosím platný e-mail." };
  if (password.length < 6) {
    return { error: "Heslo musí mít alespoň 6 znaků." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } },
  });

  if (error) {
    if (error.message.toLowerCase().includes("already registered")) {
      return { error: "Účet s tímto e-mailem už existuje. Zkus se přihlásit." };
    }
    return { error: error.message };
  }

  if (!data.session) {
    return {
      error: "Účet byl vytvořen. Potvrď prosím ověřovací odkaz v e-mailu.",
    };
  }

  revalidatePath("/", "layout");
  redirect(nextPath === "/" ? "/onboarding" : nextPath);
}

/**
 * Odhlásí aktuálního uživatele a přesměruje ho na přihlášení.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

/**
 * Založí nový byt pomocí databázové RPC funkce `create_flat` a vrátí jeho pozvánkový kód.
 */
export async function createFlatAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();

  if (!name) {
    return { error: "Zadej prosím název bytu." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_flat", {
    p_name: name,
    p_address: address || null,
  });

  if (error || !data) {
    return { error: error?.message ?? "Nepodařilo se vytvořit byt." };
  }

  revalidatePath("/", "layout");
  return {
    inviteCode: data.invite_code,
    flatName: data.name,
  };
}

/**
 * Připojí uživatele do existujícího bytu podle 6místného pozvánkového kódu.
 */
export async function joinFlatAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();

  if (code.length !== 6) {
    return { error: "Kód pozvánky musí mít přesně 6 znaků." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("join_flat_by_code", {
    p_code: code,
  });

  if (error) {
    return { error: error.message || "Byt s tímto kódem neexistuje." };
  }

  revalidatePath("/", "layout");
  redirect("/");
}
