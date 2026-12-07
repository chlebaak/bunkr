/**
 * Čte a ověřuje veřejné proměnné prostředí potřebné pro Supabase klienta.
 *
 * @returns Objekt s URL projektu a veřejným anon klíčem.
 * @throws {Error} Pokud proměnné prostředí nejsou nastaveny.
 */
export function getSupabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return { url, key };
}
