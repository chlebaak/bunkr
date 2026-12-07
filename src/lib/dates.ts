import type { Profile } from "@/types/database";

/**
 * Formátuje instanci `Date` do ISO řetězce `YYYY-MM-DD` v lokální časové zóně.
 *
 * @param date Datum k převodu.
 */
export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Vrací datum pondělí daného týdne ve formátu `YYYY-MM-DD`.
 *
 * @param offsetWeeks Posun v týdnech (0 = aktuální týden, 1 = příští, -1 = minulý).
 * @param baseDate Referenční datum (výchozí je dnešek).
 */
export function getWeekStart(offsetWeeks = 0, baseDate = new Date()): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate()
  );
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday + offsetWeeks * 7);
  return formatIsoDate(d);
}

/**
 * Vrací první a poslední den měsíce pro zadané datum ve formátu `YYYY-MM-DD`.
 *
 * @param baseDate Referenční datum (výchozí je dnešek).
 */
export function getMonthRange(baseDate = new Date()): {
  start: string;
  end: string;
} {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  const end = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0);
  return { start: formatIsoDate(start), end: formatIsoDate(end) };
}

/**
 * Vrací čitelný český popisek týdne pro přepínač v sekci úkolů.
 *
 * @param offsetWeeks Posun vůči aktuálnímu týdnu.
 * @param weekStartIso Pondělí vybraného týdne (`YYYY-MM-DD`).
 */
export function formatWeekLabel(
  offsetWeeks: number,
  weekStartIso: string
): string {
  if (offsetWeeks === 0) return "Tento týden";
  if (offsetWeeks === 1) return "Příští týden";
  if (offsetWeeks === -1) return "Minulý týden";

  const [y, m, d] = weekStartIso.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 6);
  return `${start.getDate()}.${start.getMonth() + 1}. – ${end.getDate()}.${end.getMonth() + 1}.`;
}

/**
 * Skloňuje české podstatné jméno podle počtu (`1 bod`, `2 body`, `5 bodů`).
 *
 * @param count Celé číslo.
 * @param one Tvar pro 1.
 * @param few Tvar pro 2–4.
 * @param many Tvar pro 0 a 5+.
 */
export function pluralizeCs(
  count: number,
  one: string,
  few: string,
  many: string
): string {
  const abs = Math.abs(count);
  if (abs === 1) return `${count} ${one}`;
  if (abs >= 2 && abs <= 4) return `${count} ${few}`;
  return `${count} ${many}`;
}

/**
 * Formátuje celočíselný počet bodů v češtině.
 */
export function formatPoints(points: number): string {
  return pluralizeCs(points, "bod", "body", "bodů");
}

/**
 * Formátuje desetinný průměr bodů na osobu v českém formátu (např. `4,3 bodu`).
 */
export function formatDecimalPoints(points: number): string {
  const rounded = Math.round(points * 10) / 10;
  if (Number.isInteger(rounded)) {
    return formatPoints(rounded);
  }
  const formatted = rounded.toLocaleString("cs-CZ", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${formatted} bodu`;
}

/**
 * Formátuje částku v korunách zaokrouhlenou na celé koruny.
 */
export function formatCzk(amount: number): string {
  return `${Math.round(amount).toLocaleString("cs-CZ")} Kč`;
}

/**
 * Formátuje ISO datum na krátký český tvar (`den. měsíc.`).
 */
export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("cs-CZ", {
    day: "numeric",
    month: "numeric",
  });
}

/**
 * Vrací první velké písmeno ze jména pro zobrazení v avataru.
 */
export function getInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : "?";
}

/**
 * Vytváří vyhledávací mapu `userId -> name` ze seznamu členů bytu.
 */
export function createMemberNameMap(members: Profile[]): Record<string, string> {
  return Object.fromEntries(members.map((m) => [m.id, m.name]));
}
