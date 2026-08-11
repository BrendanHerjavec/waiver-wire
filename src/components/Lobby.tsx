"use client";

import { useState } from "react";
import { IconBot } from "./Icons";
import { BOT_STYLE } from "@/lib/bots";
import { inkOn, initials, tint } from "@/lib/repColors";
import { LEAD_CATALOG } from "@/lib/leadCatalog";
import { primeAudio } from "@/lib/sound";
import type { BotPersonality, DraftState } from "@/lib/types";

const BOT_BUTTONS: BotPersonality[] = ["safe", "gambler", "passer"];

export function Lobby({
  state,
  code,
  meId,
  isHost,
  present,
  onStart,
  onChanged,
  onAddBot,
  onRemoveBot,
}: {
  state: DraftState;
  code: string;
  meId: string | null;
  isHost: boolean;
  present: Set<string>;
  onStart: () => Promise<{ ok: boolean; reason?: string }>;
  onChanged: () => void;
  /** Demo mode handles the roster locally instead of through the API. */
  onAddBot?: (personality?: BotPersonality, fillTo?: number) => void;
  onRemoveBot?: (repId: string) => void;
}) {
  const { session, reps } = state;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const humans = reps.filter((r) => !r.is_bot);
  const bots = reps.filter((r) => r.is_bot);
  const canStart = reps.length >= 2;

  const addBot = async (personality?: BotPersonality, fillTo?: number) => {
    if (onAddBot) {
      onAddBot(personality, fillTo);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/session/bots", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, personality, fillTo }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setError(data.error ?? "Could not add a bot.");
      else onChanged();
    } finally {
      setBusy(false);
    }
  };

  const removeBot = async (repId: string) => {
    if (onRemoveBot) {
      onRemoveBot(repId);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/session/bots?repId=${repId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setError(data.error ?? "Could not remove that bot.");
      else onChanged();
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    setBusy(true);
    setError(null);
    primeAudio();
    const result = await onStart();
    if (!result.ok) {
      setError(
        result.reason === "need_two_reps"
          ? "You need at least two reps in the room."
          : result.reason ?? "Could not start the draft."
      );
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1.15fr_1fr]">
      <section>
        <h1 className="text-4xl font-black tracking-[-0.03em]">The room</h1>
        <p className="mt-2 text-[13.5px]" style={{ color: "var(--text-muted)" }}>
          {onAddBot ? (
            <>
              Draft position is the order reps arrive in, and the board reveals
              to everyone at once when you start.
            </>
          ) : (
            <>
              Give people the code{" "}
              <strong className="tnum tracking-[0.18em]">{code}</strong>. Draft
              position is the order they arrive in, and the board reveals to
              everyone at once when you start.
            </>
          )}
        </p>

        <div className="mt-6 space-y-2">
          {reps.map((rep) => {
            const online = present.has(rep.id) || rep.is_bot;
            return (
              <div
                key={rep.id}
                className="ww-rise flex items-center gap-3 rounded-xl px-3.5 py-3"
                style={{
                  background: "var(--surface)",
                  border: `1px solid ${
                    rep.id === meId ? "var(--accent)" : "var(--border)"
                  }`,
                  boxShadow: "var(--shadow-card)",
                }}
              >
                <span
                  className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[12px] font-black"
                  style={{
                    background: tint(rep.color, 0.16),
                    color: rep.color,
                  }}
                  title={`Draft position ${rep.draft_position}`}
                >
                  {rep.draft_position}
                </span>

                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                  style={{ background: rep.color, color: inkOn(rep.color) }}
                >
                  {initials(rep.name)}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[14px] font-bold">
                      {rep.name}
                    </span>
                    {rep.id === meId && (
                      <span
                        className="rounded px-1 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em]"
                        style={{
                          background: "var(--accent-soft)",
                          color: "var(--accent)",
                        }}
                      >
                        You
                      </span>
                    )}
                    {rep.is_bot && (
                      <span
                        className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em]"
                        style={{
                          background: "var(--surface-sunk)",
                          color: "var(--text-faint)",
                        }}
                      >
                        <IconBot width={10} height={10} />
                        Bot
                      </span>
                    )}
                  </div>
                  <p
                    className="mt-0.5 truncate text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {rep.is_bot && rep.bot_personality
                      ? BOT_STYLE[rep.bot_personality].blurb
                      : rep.pref_industries.length
                      ? rep.pref_industries.join(" · ")
                      : "No patch set"}
                  </p>
                </div>

                <span
                  className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.1em]"
                  style={{ color: online ? "var(--good)" : "var(--text-faint)" }}
                >
                  {online ? "Here" : "Away"}
                </span>

                {isHost && rep.is_bot && (
                  <button
                    type="button"
                    onClick={() => removeBot(rep.id)}
                    disabled={busy}
                    className="shrink-0 rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em] disabled:opacity-40"
                    style={{
                      background: "var(--surface-sunk)",
                      color: "var(--text-faint)",
                    }}
                  >
                    Drop
                  </button>
                )}
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, 6 - reps.length) }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-[12px]"
              style={{
                border: "1px dashed var(--border-strong)",
                color: "var(--text-faint)",
              }}
            >
              <span className="tnum flex h-7 w-7 items-center justify-center rounded-md text-[12px] font-black">
                {reps.length + i + 1}
              </span>
              Empty seat
            </div>
          ))}
        </div>
      </section>

      <aside className="space-y-4">
        <div
          className="rounded-2xl p-5"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            boxShadow: "var(--shadow-lift)",
          }}
        >
          <div className="flex items-baseline justify-between">
            <span
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "var(--text-faint)" }}
            >
              On the board
            </span>
            <span className="tnum text-[13px] font-bold">
              {state.leads.length || LEAD_CATALOG.length} leads
            </span>
          </div>
          <dl className="mt-3 space-y-1.5 text-[12px]">
            {[
              ["Reps", `${humans.length} human · ${bots.length} bot`],
              ["Rounds", String(session.rounds)],
              ["Clock", `${session.seconds_per_pick}s per pick`],
              ["Total picks", `${reps.length * session.rounds}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt style={{ color: "var(--text-muted)" }}>{k}</dt>
                <dd className="tnum font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {isHost ? (
          <div
            className="rounded-2xl p-5"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-lift)",
            }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "var(--text-faint)" }}
            >
              Fill the empty seats
            </p>

            <div className="mt-3 space-y-1.5">
              {BOT_BUTTONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => addBot(p)}
                  disabled={busy || reps.length >= 8}
                  className="w-full rounded-lg px-3 py-2.5 text-left transition-colors disabled:opacity-40"
                  style={{
                    background: "var(--surface-sunk)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <span className="flex items-center gap-1.5 text-[12.5px] font-bold">
                    <IconBot width={12} height={12} />
                    {BOT_STYLE[p].label}
                  </span>
                  <span
                    className="mt-0.5 block text-[11px] leading-snug"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {BOT_STYLE[p].blurb}
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => addBot(undefined, 6)}
                disabled={busy || reps.length >= 6}
                className="w-full rounded-lg px-3 py-2 text-[11.5px] font-bold uppercase tracking-[0.1em] disabled:opacity-40"
                style={{
                  background: "var(--surface-sunk)",
                  color: "var(--text-muted)",
                  border: "1px dashed var(--border-strong)",
                }}
              >
                Fill to six
              </button>
            </div>

            {error && (
              <p className="mt-3 text-[11.5px]" style={{ color: "var(--live)" }}>
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={start}
              disabled={busy || !canStart}
              className="mt-4 w-full rounded-lg py-4 text-[14px] font-black uppercase tracking-[0.14em] transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-40"
              style={{ background: "var(--live)", color: "#fff" }}
            >
              {busy ? "…" : "Start the draft"}
            </button>
            {!canStart && (
              <p
                className="mt-2 text-center text-[11px]"
                style={{ color: "var(--text-faint)" }}
              >
                Two reps minimum.
              </p>
            )}
          </div>
        ) : (
          <div
            className="rounded-2xl p-5 text-center"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
            }}
          >
            <p className="text-[13px] font-semibold">Waiting on the host</p>
            <p
              className="mt-1 text-[11.5px]"
              style={{ color: "var(--text-muted)" }}
            >
              The board reveals to everyone at the same moment.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
