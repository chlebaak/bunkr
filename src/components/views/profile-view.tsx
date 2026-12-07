"use client";

import { useState, type FormEvent } from "react";
import { useFlatStore } from "@/context/flat-store";
import { Avatar } from "@/components/avatar";
import { AlertBanner, SubpageHeader } from "@/components/ui";

/**
 * Formulář pro úpravu zobrazovaného jména přihlášeného uživatele.
 */
export function ProfileView() {
  const { profile, updateProfileName } = useFlatStore();
  const [name, setName] = useState(profile.name);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);

    const res = await updateProfileName(name);
    setSaving(false);

    if (res.error) setError(res.error);
    else setSaved(true);
  };

  return (
    <main className="px-4 pt-5 pb-6">
      <SubpageHeader title="Profil" backHref="/more" />

      <div className="bunkr-card p-6">
        <div className="mb-5 flex flex-col items-center">
          <Avatar name={name || profile.name} size="lg" />
          <p className="mt-2 text-xs text-bunkr-muted">{profile.email}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block text-xs font-medium text-bunkr-muted"
            >
              Zobrazované jméno
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bunkr-input py-3"
            />
          </div>

          {error ? <AlertBanner message={error} /> : null}
          {saved ? (
            <AlertBanner message="Profil byl uložen." variant="success" />
          ) : null}

          <button type="submit" disabled={saving} className="bunkr-btn-primary w-full">
            {saving ? "Ukládám..." : "Uložit změny"}
          </button>
        </form>
      </div>
    </main>
  );
}
