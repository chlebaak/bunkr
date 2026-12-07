import { notFound } from "next/navigation";
import { getInitialFlatData } from "@/lib/auth";
import { isAppPath } from "@/lib/routes";
import { AppShell } from "@/components/app-shell";

/**
 * Jediný serverový vstupní bod pro všechny přihlášené obrazovky aplikace.
 * Načte všechna data bytu jednou při prvním otevření a předá je klientské skořápce `AppShell`.
 */
export default async function AppCatchAllPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const pathname = slug && slug.length > 0 ? `/${slug.join("/")}` : "/";

  if (!isAppPath(pathname)) {
    notFound();
  }

  const [initialData, resolvedSearch] = await Promise.all([
    getInitialFlatData(),
    searchParams,
  ]);

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(resolvedSearch)) {
    if (typeof value === "string") query.set(key, value);
    else if (Array.isArray(value) && value[0]) query.set(key, value[0]);
  }
  const initialSearch = query.toString() ? `?${query.toString()}` : "";

  return (
    <AppShell
      initialData={initialData}
      initialPath={pathname}
      initialSearch={initialSearch}
    />
  );
}
