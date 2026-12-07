import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { OnboardingClient } from "./onboarding-client";
import type { Profile } from "@/types/database";

/**
 * Stránka pro založení nového bytu nebo připojení k existujícímu bytu.
 */
export default async function OnboardingPage() {
  const user = await getAuthUser();
  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (profile?.flat_id) {
    redirect("/");
  }

  return (
    <OnboardingClient
      userName={profile?.name ?? user.email?.split("@")[0] ?? "Spolubydlící"}
    />
  );
}
