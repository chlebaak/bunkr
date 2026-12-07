import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "./register-form";

/**
 * Registrační stránka aplikace.
 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getAuthUser();
  const { next } = await searchParams;

  if (user) {
    redirect(next && next.startsWith("/") ? next : "/onboarding");
  }

  return (
    <AuthShell
      title="Založit účet v Bunkru"
      subtitle="Rychlá registrace bez zbytečností"
    >
      <RegisterForm nextPath={next} />
    </AuthShell>
  );
}
