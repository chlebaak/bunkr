import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

/**
 * Přihlašovací stránka aplikace.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getAuthUser();
  const { next } = await searchParams;

  if (user) {
    redirect(next && next.startsWith("/") ? next : "/");
  }

  return (
    <AuthShell
      title="Vítej zpátky v Bunkru"
      subtitle="Přihlas se do svého společného bytu"
    >
      <LoginForm nextPath={next} />
    </AuthShell>
  );
}
