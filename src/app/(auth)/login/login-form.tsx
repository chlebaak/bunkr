"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, type ActionState } from "@/app/(auth)/actions";
import { AlertBanner } from "@/components/ui";

const initialState: ActionState = {};

/**
 * Formulář pro přihlášení e-mailem a heslem.
 */
export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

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
          placeholder="jan@email.cz"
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
          autoComplete="current-password"
          placeholder="••••••••"
          className="bunkr-input py-3"
        />
      </div>

      {state.error ? <AlertBanner message={state.error} /> : null}

      <button type="submit" disabled={isPending} className="bunkr-btn-primary w-full">
        {isPending ? "Přihlašuji..." : "Přihlásit se"}
      </button>

      <p className="pt-2 text-center text-sm text-bunkr-muted">
        Ještě nemáš účet?{" "}
        <Link
          href={nextPath ? `/register?next=${encodeURIComponent(nextPath)}` : "/register"}
          className="font-semibold text-bunkr-olive hover:underline"
        >
          Zaregistrovat se
        </Link>
      </p>
    </form>
  );
}
