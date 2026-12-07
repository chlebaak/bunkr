import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { JoinClient } from "./join-client";

/**
 * Stránka pro zpracování pozvánkového odkazu `/join/[code]`.
 * Nepřihlášeného uživatele pošle na registraci s návratovou adresou zpět na pozvánku.
 */
export default async function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalized = code.trim().toUpperCase();
  const user = await getAuthUser();

  if (!user) {
    redirect(`/register?next=${encodeURIComponent(`/join/${normalized}`)}`);
  }

  return <JoinClient code={normalized} />;
}
