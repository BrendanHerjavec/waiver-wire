"use client";

import { useState } from "react";
import { ProfilePicker } from "./ProfilePicker";
import { rememberRep } from "@/lib/identity";
import { primeAudio } from "@/lib/sound";
import type { SeatBand } from "@/lib/fit";

/** Shown when somebody opens a room link without a seat. */
export function JoinPrompt({
  code,
  onJoined,
}: {
  code: string;
  onJoined: () => void;
}) {
  const [name, setName] = useState("");
  const [industries, setIndustries] = useState<string[]>([]);
  const [seatBand, setSeatBand] = useState<SeatBand>("mid");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    primeAudio();
    try {
      const res = await fetch("/api/session/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, name, industries, seatBand }),
      });
      const data = (await res.json()) as { repId?: string; error?: string };
      if (!res.ok || !data.repId) {
        setError(data.error ?? "Could not take a seat.");
        setBusy(false);
        return;
      }
      rememberRep(code, data.repId);
      onJoined();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <main className="ww-backdrop flex min-h-screen items-start justify-center px-6 py-14">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl p-6"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-lift)",
        }}
      >
        <p
          className="text-[10px] font-bold uppercase tracking-[0.16em]"
          style={{ color: "var(--text-faint)" }}
        >
          Room {code}
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-[-0.03em]">
          Take a seat
        </h1>

        <div className="my-5">
          <label
            className="text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ color: "var(--text-faint)" }}
          >
            Your name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Priya Nair"
            maxLength={28}
            autoComplete="off"
            className="mt-1.5 w-full rounded-lg px-3 py-2.5 text-[15px] font-semibold outline-none focus:border-[var(--accent)]"
            style={{
              background: "var(--surface-sunk)",
              border: "1px solid var(--border)",
              color: "var(--text)",
            }}
          />
        </div>

        <ProfilePicker
          industries={industries}
          seatBand={seatBand}
          onIndustries={setIndustries}
          onSeatBand={setSeatBand}
        />

        {error && (
          <p className="mt-4 text-[12px]" style={{ color: "var(--live)" }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="mt-5 w-full rounded-lg py-3.5 text-[13px] font-bold uppercase tracking-[0.12em] disabled:opacity-40"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {busy ? "Working…" : "Join the draft"}
        </button>
      </form>
    </main>
  );
}
