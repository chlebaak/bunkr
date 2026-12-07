"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { isAppPath, type AppPath } from "@/lib/routes";

export type { AppPath } from "@/lib/routes";

interface RouterLocation {
  pathname: AppPath;
  search: string;
}

interface AppRouterContextValue {
  pathname: AppPath;
  searchParams: URLSearchParams;
  navigate: (href: string, options?: { replace?: boolean }) => void;
}

const AppRouterContext = createContext<AppRouterContextValue | null>(null);

/**
 * Rozdělí relativní URL na normalizovanou cestu a query řetězec.
 */
function parseHref(href: string): RouterLocation {
  const [rawPath, rawSearch = ""] = href.split("?");
  const cleaned = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
  const pathname: AppPath = isAppPath(cleaned) ? cleaned : "/";
  return {
    pathname,
    search: rawSearch ? `?${rawSearch}` : "",
  };
}

interface AppRouterProviderProps {
  initialPath: AppPath;
  initialSearch: string;
  children: ReactNode;
}

/**
 * Lehký klientský router nad History API pro okamžité přepínání sekcí bez síťového čekání.
 * Zachovává reálné URL v adresním řádku i funkční tlačítka Zpět/Vpřed.
 */
export function AppRouterProvider({
  initialPath,
  initialSearch,
  children,
}: AppRouterProviderProps) {
  const [location, setLocation] = useState<RouterLocation>({
    pathname: initialPath,
    search: initialSearch,
  });

  useEffect(() => {
    const handlePopState = () => {
      setLocation(parseHref(window.location.pathname + window.location.search));
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback(
    (href: string, options?: { replace?: boolean }) => {
      const next = parseHref(href);
      const url = `${next.pathname}${next.search}`;

      if (options?.replace) {
        window.history.replaceState(null, "", url);
      } else if (
        next.pathname !== location.pathname ||
        next.search !== location.search
      ) {
        window.history.pushState(null, "", url);
      }

      setLocation(next);
      if (next.pathname !== location.pathname) {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    },
    [location.pathname, location.search]
  );

  const value = useMemo<AppRouterContextValue>(
    () => ({
      pathname: location.pathname,
      searchParams: new URLSearchParams(location.search),
      navigate,
    }),
    [location.pathname, location.search, navigate]
  );

  return (
    <AppRouterContext.Provider value={value}>
      {children}
    </AppRouterContext.Provider>
  );
}

/**
 * Hook pro čtení aktuální cesty, query parametrů a okamžitou klientskou navigaci.
 */
export function useAppRouter(): AppRouterContextValue {
  const ctx = useContext(AppRouterContext);
  if (!ctx) {
    throw new Error("useAppRouter must be used inside AppRouterProvider.");
  }
  return ctx;
}

interface AppLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  href: string;
  replace?: boolean;
}

/**
 * Odkaz pro okamžitou klientskou navigaci uvnitř aplikace se zachováním nativního chování
 * pro otevírání v novém panelu (Cmd/Ctrl/prostřední tlačítko).
 */
export function AppLink({
  href,
  replace,
  onClick,
  children,
  ...rest
}: AppLinkProps) {
  const { navigate } = useAppRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    navigate(href, { replace });
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
