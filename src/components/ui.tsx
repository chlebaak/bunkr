"use client";

import { useEffect, type ReactNode } from "react";
import { Check, ChevronLeft, X } from "lucide-react";
import { AppLink } from "@/context/router";

interface TabHeaderProps {
  /** Hlavní nadpis obrazovky. */
  title: string;
  /** Volitelný akční prvek vpravo (např. avatar nebo tlačítko "+"). */
  action?: ReactNode;
}

/**
 * Hlavička hlavní záložky s velkým nadpisem a volitelnou akcí vpravo.
 */
export function TabHeader({ title, action }: TabHeaderProps) {
  return (
    <header className="mb-5 flex items-center justify-between px-1">
      <h1 className="text-[28px] font-bold tracking-tight text-bunkr-ink">
        {title}
      </h1>
      {action ?? null}
    </header>
  );
}

interface SubpageHeaderProps {
  /** Nadpis podstránky zarovnaný na střed. */
  title: string;
  /** Cílová URL tlačítka zpět/zavřít. */
  backHref: string;
  /** Popisek tlačítka pro čtečky obrazovky. */
  backLabel?: string;
  /** Varianta ikony: šipka zpět nebo křížek pro modální flow. */
  backIcon?: "back" | "close";
  /** Volitelný akční prvek vpravo. */
  action?: ReactNode;
}

/**
 * Kompaktní horní lišta pro podstránky s návratovým tlačítkem a vycentrovaným nadpisem.
 */
export function SubpageHeader({
  title,
  backHref,
  backLabel = "Zpět",
  backIcon = "back",
  action,
}: SubpageHeaderProps) {
  const Icon = backIcon === "close" ? X : ChevronLeft;

  return (
    <header className="mb-5 flex items-center justify-between px-1">
      <AppLink
        href={backHref}
        aria-label={backLabel}
        className="bunkr-press rounded-full p-1.5 text-bunkr-ink hover:bg-bunkr-sand/60"
      >
        <Icon className="h-5 w-5" />
      </AppLink>
      <h1 className="text-base font-bold text-bunkr-ink">{title}</h1>
      <div className="flex w-8 justify-end">{action ?? null}</div>
    </header>
  );
}

interface SheetModalProps {
  /** Určuje, zda je modal otevřený. */
  open: boolean;
  /** Callback pro zavření modalu (křížek, klik mimo obsah nebo klávesa Escape). */
  onClose: () => void;
  /** Nadpis modalu. */
  title: string;
  /** Obsah formuláře nebo dialogu. */
  children: ReactNode;
}

/**
 * Spodní vysouvací sheet na mobilu a centrovaný dialog na větších obrazovkách.
 */
export function SheetModal({ open, onClose, title, children }: SheetModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div className="animate-sheet-up max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-bunkr-bg p-6 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-bunkr-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít"
            className="bunkr-press rounded-full p-1.5 text-bunkr-muted hover:bg-bunkr-sand/80 hover:text-bunkr-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

interface CheckCircleProps {
  /** Stav zaškrtnutí. */
  checked: boolean;
  /** Zda je checkbox aktivní pro aktuálního uživatele. */
  interactive?: boolean;
}

/**
 * Kruhový zaškrtávací indikátor používaný u úkolů a nákupních položek.
 */
export function CheckCircle({ checked, interactive = true }: CheckCircleProps) {
  return (
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,transform] duration-150 ${
        checked
          ? "animate-check-pop bg-bunkr-olive text-white"
          : interactive
          ? "border-[1.8px] border-bunkr-olive bg-transparent"
          : "border-[1.5px] border-bunkr-border bg-transparent"
      }`}
    >
      {checked ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
    </span>
  );
}

interface AlertBannerProps {
  /** Text zprávy. */
  message: string;
  /** Typ upozornění ovlivňující barevné zvýraznění. */
  variant?: "error" | "success";
}

/**
 * Kompaktní informační proužek pro chyby a potvrzení formulářů.
 */
export function AlertBanner({ message, variant = "error" }: AlertBannerProps) {
  const styles =
    variant === "success"
      ? "bg-bunkr-success/10 text-bunkr-success"
      : "bg-bunkr-danger/10 text-bunkr-danger";

  return (
    <p
      role={variant === "error" ? "alert" : "status"}
      className={`animate-item-enter rounded-xl px-3.5 py-2.5 text-xs font-medium ${styles}`}
    >
      {message}
    </p>
  );
}

interface EmptyStateProps {
  /** Ikona zobrazená v pískovém kruhu. */
  icon: ReactNode;
  /** Hlavní text prázdného stavu. */
  title: string;
  /** Doplňující popis. */
  description: string;
  /** Volitelný obal v bílé kartě. */
  boxed?: boolean;
}

/**
 * Jednotné zobrazení prázdných seznamů napříč sekcemi aplikace.
 */
export function EmptyState({
  icon,
  title,
  description,
  boxed = false,
}: EmptyStateProps) {
  return (
    <div
      className={`animate-item-enter flex flex-col items-center text-center ${
        boxed ? "bunkr-card p-8" : "px-6 py-14"
      }`}
    >
      <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-bunkr-sand text-bunkr-olive">
        {icon}
      </div>
      <h2 className="text-base font-semibold text-bunkr-ink">{title}</h2>
      <p className="mt-1.5 max-w-[260px] text-xs leading-relaxed text-bunkr-muted">
        {description}
      </p>
    </div>
  );
}
