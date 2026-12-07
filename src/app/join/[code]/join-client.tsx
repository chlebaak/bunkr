"use client";

import { useActionState } from "react";
import Link from "next/link";
import Image from "next/image";
import { joinFlatAction, type ActionState } from "@/app/(auth)/actions";
import { AlertBanner } from "@/components/ui";

const initialState: ActionState = {};

/**
 * Potvrzovací karta pro připojení do bytu přes pozvánkový odkaz.
 */
export function JoinClient({ code }: { code: string }) {
  const [state, formAction, isPending] = useActionState(
    joinFlatAction,
    initialState
  );

  return (
    <main className="animate-page-enter flex min-h-dvh flex-col justify-center px-6 py-10">
      <div className="bunkr-card p-6 text-center">
        <Image
          src="/icon.png"
          alt="Bunkr"
          width={56}
          height={56}
          className="mx-auto mb-4 rounded-2xl"
        />
        <h1 className="text-xl font-bold text-bunkr-ink">Pozvánka do bytu</h1>
        <p className="mt-2 text-sm text-bunkr-muted">
          Byl jsi pozván do společného bytu v Bunkru pomocí kódu:
        </p>

        <p className="my-5 rounded-xl bg-bunkr-bg py-3 font-mono text-2xl font-bold tracking-[0.22em] text-bunkr-ink">
          {code}
        </p>

        {state.error ? (
          <div className="mb-4 text-left">
            <AlertBanner message={state.error} />
          </div>
        ) : null}

        <form action={formAction}>
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            disabled={isPending}
            className="bunkr-btn-primary w-full"
          >
            {isPending ? "Připojuji..." : "Připojit se do bytu"}
          </button>
        </form>

        <Link
          href="/"
          className="mt-3 block text-xs font-medium text-bunkr-muted hover:text-bunkr-ink"
        >
          Zrušit a vrátit se
        </Link>
      </div>
    </main>
  );
}
