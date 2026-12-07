"use client";

import { useActionState } from "react";
import Link from "next/link";
import { registerAction, type ActionState } from "@/app/(auth)/actions";
import { AlertBanner } from "@/components/ui";

const initialState: ActionState = {};

/**
 * Registrační formulář pro vytvoření nového účtu.
 */
export function RegisterForm({ nextPath }: { nextPath?: string }) {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      <div>
        <label
          htmlFor="name"
          className="mb-1.5 block text-sm font-medium text-bunkr-ink"
        >
          Jméno (jak tě uvidí spolubydlící)
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          autoComplete="name"
          placeholder="Petr"
          className="bunkr-input py-3"
        />
      </div>

      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-sm font-medium text-bunkr-ink"
        >
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="petr@email.cz"
          className="bunkr-input py-3"
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-sm font-medium text-bunkr-ink"
        >
          Heslo
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="Alespoň 6 znaků"
          className="bunkr-input py-3"
        />
      </div>

      {state.error ? <AlertBanner message={state.error} /> : null}

      <button type="submit" disabled={isPending} className="bunkr-btn-primary w-full">
        {isPending ? "Vytvářím účet..." : "Vytvořit účet"}
      </button>

      <p className="pt-2 text-center text-sm text-bunkr-muted">
        Už máš účet?{" "}
        <Link
          href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
          className="font-semibold text-bunkr-olive hover:underline"
        >
          Přihlásit se
        </Link>
      </p>
    </form>
  );
}
