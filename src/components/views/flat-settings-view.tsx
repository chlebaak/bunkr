"use client";

import { useState, type FormEvent } from "react";
import { useFlatStore } from "@/context/flat-store";
import { AlertBanner, SubpageHeader } from "@/components/ui";

/**
 * Nastavení názvu a adresy bytu (editovatelné pro vlastníka) a opuštění bytu pro člena.
 */
export function FlatSettingsView() {
  const { profile, flat, updateFlat, leaveFlat } = useFlatStore();
  const isOwner = profile.role === "owner";

  const [name, setName] = useState(flat.name);
  const [address, setAddress] = useState(flat.address ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);

    const res = await updateFlat(name, address);
    setSaving(false);

    if (res.error) setError(res.error);
    else setSaved(true);
  };

  const handleLeave = async () => {
    setError(null);
    setSaving(true);
    const res = await leaveFlat();
    if (res.error) {
      setError(res.error);
      setSaving(false);
    }
  };

  return (
    <main className="px-4 pt-5 pb-6">
      <SubpageHeader title="Nastavení bytu" backHref="/more" />

      <div className="bunkr-card p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="flat-name"
              className="mb-1.5 block text-xs font-medium text-bunkr-muted"
            >
              Název bytu
            </label>
            <input
              id="flat-name"
              type="text"
              required
              disabled={!isOwner}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bunkr-input py-3"
            />
          </div>

          <div>
            <label
              htmlFor="flat-address"
              className="mb-1.5 block text-xs font-medium text-bunkr-muted"
            >
              Adresa
            </label>
            <input
              id="flat-address"
              type="text"
              disabled={!isOwner}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Nepovinné"
              className="bunkr-input py-3"
            />
          </div>

          {error ? <AlertBanner message={error} /> : null}
          {saved ? (
            <AlertBanner message="Nastavení bytu uloženo." variant="success" />
          ) : null}

          {isOwner ? (
            <button type="submit" disabled={saving} className="bunkr-btn-primary w-full">
              {saving ? "Ukládám..." : "Uložit nastavení"}
            </button>
          ) : (
            <p className="text-xs text-bunkr-muted">
              Údaje o bytě může měnit pouze vlastník bytu.
            </p>
          )}
        </form>
      </div>

      {!isOwner ? (
        <div className="mt-5">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleLeave()}
            className="bunkr-row-card bunkr-press w-full py-3.5 text-sm font-semibold text-bunkr-danger hover:bg-bunkr-danger/5 disabled:opacity-60"
          >
            Opustit byt
          </button>
        </div>
      ) : null}
    </main>
  );
}
