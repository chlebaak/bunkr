import Image from "next/image";
import type { ReactNode } from "react";

interface AuthShellProps {
  /** Hlavní nadpis obrazovky. */
  title: string;
  /** Krátký podnadpis pod nadpisem. */
  subtitle: string;
  /** Formulář zobrazený uvnitř karty. */
  children: ReactNode;
}

/**
 * Sdílené rozvržení pro přihlašovací a registrační obrazovku.
 */
export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <main className="animate-page-enter flex min-h-dvh flex-col justify-center px-6 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Image
          src="/icon.png"
          alt="Bunkr"
          width={68}
          height={68}
          className="mb-4 rounded-2xl shadow-sm"
          priority
        />
        <h1 className="text-2xl font-bold tracking-tight text-bunkr-ink">
          {title}
        </h1>
        <p className="mt-1 text-sm text-bunkr-muted">{subtitle}</p>
      </div>
      <div className="bunkr-card p-6">{children}</div>
    </main>
  );
}
