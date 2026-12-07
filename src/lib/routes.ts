/** Seznam platných cest uvnitř hlavní aplikační skořápky. */
export const APP_PATHS = [
  "/",
  "/tasks",
  "/tasks/plan",
  "/tasks/points",
  "/shopping",
  "/finance",
  "/more",
  "/more/rules",
  "/more/members",
  "/more/profile",
  "/more/flat",
] as const;

/** Povolená cesta uvnitř přihlášené části aplikace. */
export type AppPath = (typeof APP_PATHS)[number];

const APP_PATH_SET = new Set<string>(APP_PATHS);

/**
 * Ověří, zda zadaná cesta patří mezi podporované obrazovky aplikace.
 *
 * @param pathname Normalizovaná cesta (např. `"/tasks"`).
 */
export function isAppPath(pathname: string): pathname is AppPath {
  return APP_PATH_SET.has(pathname);
}
