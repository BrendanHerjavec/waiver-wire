"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ProfilePicker } from "./ProfilePicker";
import { rememberRep } from "@/lib/identity";
import { normalizeRoomCode } from "@/lib/roomCode";
import { primeAudio } from "@/lib/sound";
import type { SeatBand } from "@/lib/fit";

type Mode = "host" | "join";

export function HomeForms({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("host");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [industries, setIndustries] = useState<string[]>([]);
  const [seatBand, setSeatBand] = useState<SeatBand>("mid");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!configured) {
      setError("Supabase is not connected yet.");
      return;
    }
    setBusy(true);
    primeAudio();

    try {
      const res = await fetch(
        mode === "host" ? "/api/session/create" : "/api/session/join",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(
            mode === "host"
              ? { hostName: name, industries, seatBand }
              : { code: normalizeRoomCode(code), name, industries, seatBand }
          ),
        }
      );
      const data = (await res.json()) as {
        code?: string;
        repId?: string;
        isHost?: boolean;
        error?: string;
      };

      if (!res.ok || !data.code || !data.repId) {
        setError(data.error ?? "Something went wrong.");
        setBusy(false);
        return;
      }

      rememberRep(data.code, data.repId, Boolean(data.isHost));
      router.push(`/room/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  const inputStyle = {
    background: "var(--surface-sunk)",
    border: "1px solid var(--border)",
    color: "var(--text)",
  } as const;

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl p-6 text-left"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        boxShadow: "var(--shadow-lift)",
      }}
    >
      <div
        className="mb-5 grid grid-cols-2 gap-1 rounded-lg p-1"
        style={{ background: "var(--surface-sunk)" }}
      >
        {(["host", "join"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setError(null);
            }}
            className="rounded-md px-3 py-2 text-[12px] font-bold uppercase tracking-[0.1em] transition-colors"
            style={{
              background: mode === m ? "var(--surface)" : "transparent",
              color: mode === m ? "var(--text)" : "var(--text-faint)",
              boxShadow: mode === m ? "var(--shadow-card)" : undefined,
            }}
          >
            {m === "host" ? "Host a draft" : "Join with a code"}
          </button>
        ))}
      </div>

      {mode === "join" && (
        <div className="mb-4">
          <label
            className="text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ color: "var(--text-faint)" }}
          >
            Room code
          </label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABCD"
            maxLength={6}
            autoComplete="off"
            className="tnum mt-1.5 w-full rounded-lg px-3 py-3 text-2xl font-black uppercase tracking-[0.35em] outline-none focus:border-[var(--accent)]"
            style={inputStyle}
          />
        </div>
      )}

      <div className="mb-5">
        <label
          className="text-[10px] font-bold uppercase tracking-[0.14em]"
          style={{ color: "var(--text-faint)" }}
        >
          Your name
        </label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Jordan Reese"
          maxLength={28}
          autoComplete="off"
          className="mt-1.5 w-full rounded-lg px-3 py-2.5 text-[15px] font-semibold outline-none focus:border-[var(--accent)]"
          style={inputStyle}
        />
      </div>

      <ProfilePicker
        industries={industries}
        seatBand={seatBand}
        onIndustries={setIndustries}
        onSeatBand={setSeatBand}
      />

      {error && (
        <p
          className="mt-4 rounded-lg px-3 py-2 text-[12px] font-medium"
          style={{
            background: "var(--surface-sunk)",
            color: "var(--live)",
            border: "1px solid var(--border)",
          }}
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !name.trim() || (mode === "join" && !code.trim())}
        className="mt-5 w-full rounded-lg py-3.5 text-[13px] font-bold uppercase tracking-[0.12em] transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-40"
        style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
      >
        {busy
          ? "Working…"
          : mode === "host"
          ? "Open the room"
          : "Take a seat"}
      </button>
    </form>
  );
}
