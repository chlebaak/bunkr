"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Home, KeyRound, LogOut } from "lucide-react";
import {
  createFlatAction,
  joinFlatAction,
  logoutAction,
  type ActionState,
} from "@/app/(auth)/actions";
import { AlertBanner } from "@/components/ui";

type Step = "choice" | "create" | "join";

const initialState: ActionState = {};

/**
 * Interaktivní průvodce připojením k bytu nebo založením nového bytu.
 */
export function OnboardingClient({ userName }: { userName: string }) {
  const [step, setStep] = useState<Step>("choice");
  const [copied, setCopied] = useState(false);

  const [createState, createFormAction, createPending] = useActionState(
    createFlatAction,
    initialState
  );
  const [joinState, joinFormAction, joinPending] = useActionState(
    joinFlatAction,
    initialState
  );

  if (createState.inviteCode) {
    const handleCopy = async () => {
      const inviteUrl = `${window.location.origin}/join/${createState.inviteCode}`;
      try {
        await navigator.clipboard.writeText(inviteUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Clipboard API může být v ne-HTTPS prostředí nedostupné.
      }
    };

    return (
      <main className="animate-page-enter flex min-h-dvh flex-col justify-between px-6 py-10">
        <div>
          <p className="text-sm font-medium text-bunkr-olive">Byt vytvořen</p>
          <h1 className="mt-1 text-2xl font-bold text-bunkr-ink">
            Pozvi spolubydlící
          </h1>
          <p className="mt-2 text-sm text-bunkr-muted">
            Byt <strong>{createState.flatName}</strong> je připravený. Pošli
            spolubydlícím kód nebo odkaz, aby se mohli hned připojit.
          </p>

          <div className="bunkr-card mt-6 p-6 text-center">
            <p className="text-xs font-medium tracking-wider text-bunkr-muted uppercase">
              6místný kód pozvánky
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-[0.22em] text-bunkr-ink">
              {createState.inviteCode}
            </p>

            <button
              type="button"
              onClick={handleCopy}
              className="bunkr-btn-secondary mt-5 w-full py-3 text-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  Odkaz zkopírován
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Zkopírovat pozvánkový odkaz
                </>
              )}
            </button>
          </div>
        </div>

        <Link href="/" className="bunkr-btn-primary mt-8 w-full">
          Pokračovat do bytu
        </Link>
      </main>
    );
  }

  return (
    <main className="animate-page-enter flex min-h-dvh flex-col justify-between px-6 py-10">
      <div>
        <div className="mb-8 flex items-center justify-between">
          {step !== "choice" ? (
            <button
              type="button"
              onClick={() => setStep("choice")}
              className="bunkr-press flex items-center gap-1.5 text-sm font-medium text-bunkr-olive"
            >
              <ArrowLeft className="h-4 w-4" />
              Zpět
            </button>
          ) : (
            <span className="text-sm font-medium text-bunkr-muted">
              Ahoj, {userName}
            </span>
          )}

          <form action={logoutAction}>
            <button
              type="submit"
              className="bunkr-press flex items-center gap-1 text-xs font-medium text-bunkr-muted hover:text-bunkr-ink"
            >
              <LogOut className="h-3.5 w-3.5" />
              Odhlásit
            </button>
          </form>
        </div>

        {step === "choice" ? (
          <div key="choice" className="animate-item-enter">
            <h1 className="text-3xl font-bold tracking-tight text-bunkr-ink">
              Tvůj byt
            </h1>
            <p className="mt-2 text-sm text-bunkr-muted">
              Založ nový společný byt, nebo se připoj k existujícímu pomocí
              kódu pozvánky.
            </p>

            <div className="mt-8 space-y-3">
              <button
                type="button"
                onClick={() => setStep("create")}
                className="bunkr-card bunkr-press flex w-full items-center gap-4 p-5 text-left"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-bunkr-olive text-white">
                  <Home className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-bunkr-ink">
                    Vytvořit nový byt
                  </p>
                  <p className="mt-0.5 text-xs text-bunkr-muted">
                    Staneš se vlastníkem a pozveš spolubydlící
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStep("join")}
                className="bunkr-card bunkr-press flex w-full items-center gap-4 p-5 text-left"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-bunkr-sand text-bunkr-olive">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-bunkr-ink">Mám pozvánku</p>
                  <p className="mt-0.5 text-xs text-bunkr-muted">
                    Zadej 6místný kód od spolubydlícího
                  </p>
                </div>
              </button>
            </div>
          </div>
        ) : null}

        {step === "create" ? (
          <div key="create" className="animate-item-enter">
            <h1 className="text-2xl font-bold text-bunkr-ink">Nový byt</h1>
            <p className="mt-1 text-sm text-bunkr-muted">
              Pojmenuj váš byt nebo kolejní pokoj.
            </p>

            <form action={createFormAction} className="bunkr-card mt-6 space-y-4 p-6">
              <div>
                <label
                  htmlFor="name"
                  className="mb-1.5 block text-sm font-medium text-bunkr-ink"
                >
                  Název bytu
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  placeholder="např. Byt U Lípy"
                  className="bunkr-input py-3"
                />
              </div>

              <div>
                <label
                  htmlFor="address"
                  className="mb-1.5 block text-sm font-medium text-bunkr-ink"
                >
                  Adresa{" "}
                  <span className="font-normal text-bunkr-muted">(nepovinné)</span>
                </label>
                <input
                  id="address"
                  name="address"
                  type="text"
                  placeholder="Žižkov, Praha 3"
                  className="bunkr-input py-3"
                />
              </div>

              {createState.error ? <AlertBanner message={createState.error} /> : null}

              <button
                type="submit"
                disabled={createPending}
                className="bunkr-btn-primary w-full"
              >
                {createPending ? "Vytvářím byt..." : "Vytvořit byt"}
              </button>
            </form>
          </div>
        ) : null}

        {step === "join" ? (
          <div key="join" className="animate-item-enter">
            <h1 className="text-2xl font-bold text-bunkr-ink">
              Připojit se do bytu
            </h1>
            <p className="mt-1 text-sm text-bunkr-muted">
              Zadej 6místný kód, který ti poslal vlastník bytu.
            </p>

            <form action={joinFormAction} className="bunkr-card mt-6 space-y-4 p-6">
              <div>
                <label
                  htmlFor="code"
                  className="mb-1.5 block text-sm font-medium text-bunkr-ink"
                >
                  Kód pozvánky
                </label>
                <input
                  id="code"
                  name="code"
                  type="text"
                  required
                  maxLength={6}
                  placeholder="ABC123"
                  className="bunkr-input py-3 text-center font-mono text-xl font-bold uppercase tracking-[0.25em]"
                />
              </div>

              {joinState.error ? <AlertBanner message={joinState.error} /> : null}

              <button
                type="submit"
                disabled={joinPending}
                className="bunkr-btn-primary w-full"
              >
                {joinPending ? "Připojuji..." : "Připojit se"}
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </main>
  );
}
