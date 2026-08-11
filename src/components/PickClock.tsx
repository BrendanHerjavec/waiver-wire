"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { IconBot } from "./Icons";
import { BOT_STYLE } from "@/lib/bots";
import { getClock, getServerClock, subscribeClock } from "@/lib/clock";
import { inkOn, tint } from "@/lib/repColors";
import { sfx } from "@/lib/sound";
import type { Rep, Session } from "@/lib/types";

/**
 * Seconds left on the *server's* clock, ticking locally between refreshes.
 *
 * The deadline is authoritative and comes from Postgres; `clockOffset` corrects
 * for the difference between this machine's clock and the server's, so two
 * laptops in the same room see the same number.
 */
export function useSecondsLeft(session: Session, clockOffset: number) {
  const now = useSyncExternalStore(subscribeClock, getClock, getServerClock);

  if (session.status !== "live" || !session.pick_deadline || now === 0) {
    return session.seconds_per_pick;
  }
  const deadline = new Date(session.pick_deadline).getTime();
  return Math.max(0, (deadline - (now + clockOffset)) / 1000);
}

/**
 * The two biggest things on screen: who is up, and how long they have.
 */
export function PickClock({
  rep,
  secondsLeft,
  totalSeconds,
  pickNumber,
  round,
  rounds,
  isMe,
  onPass,
  passing,
}: {
  rep: Rep | null;
  secondsLeft: number;
  totalSeconds: number;
  pickNumber: number;
  round: number;
  rounds: number;
  isMe: boolean;
  onPass?: () => void;
  passing?: boolean;
}) {
  const whole = Math.ceil(secondsLeft);
  const urgent = whole <= 10;
  const critical = whole <= 3;
  const lastTick = useRef<number>(-1);

  // Tick under the final ten seconds, once per whole second.
  useEffect(() => {
    if (whole === lastTick.current) return;
    lastTick.current = whole;
    if (whole > 0 && whole <= 3) sfx.tickUrgent();
    else if (whole > 0 && whole <= 10) sfx.tick();
  }, [whole]);

  const accent = rep?.color ?? "var(--accent)";
  const pct = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;

  return (
    <section
      className="relative overflow-hidden"
      style={{
        background: isMe ? tint(accent, 0.1) : "var(--surface)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {/* the clock drains left to right behind everything */}
      <span
        className="absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear"
        style={{
          width: `${pct * 100}%`,
          background: tint(critical ? "#e11d48" : accent, 0.12),
        }}
      />

      <div className="relative mx-auto flex max-w-[1600px] items-center gap-6 px-6 py-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="tnum rounded px-1.5 py-0.5 text-[11px] font-black uppercase tracking-[0.1em]"
              style={{ background: accent, color: inkOn(accent) }}
            >
              Pick {pickNumber}
            </span>
            <span
              className="text-[11px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "var(--text-muted)" }}
            >
              Round {round} of {rounds}
            </span>
            {rep?.is_bot && rep.bot_personality && (
              <span
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]"
                style={{
                  background: "var(--surface-sunk)",
                  color: "var(--text-faint)",
                }}
              >
                <IconBot width={11} height={11} />
                {BOT_STYLE[rep.bot_personality].label}
              </span>
            )}
          </div>

          <h2
            className="mt-1 truncate text-[64px] font-black leading-[0.95] tracking-[-0.045em]"
            style={{ color: isMe ? accent : "var(--text)" }}
            title={rep?.name}
          >
            {rep?.name ?? "—"}
          </h2>

          <p
            className="mt-0.5 text-[13px] font-bold uppercase tracking-[0.18em]"
            style={{ color: isMe ? accent : "var(--text-faint)" }}
          >
            {isMe ? "You are on the clock" : "On the clock"}
          </p>
        </div>

        {isMe && onPass && (
          <button
            type="button"
            onClick={onPass}
            disabled={passing}
            className="shrink-0 self-center rounded-lg px-5 py-3 text-[12px] font-bold uppercase tracking-[0.12em] transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-40"
            style={{
              background: "var(--surface-sunk)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-strong)",
            }}
          >
            {passing ? "…" : "Pass"}
          </button>
        )}

        <div className="shrink-0 text-right">
          <div
            className="tnum text-[92px] font-black leading-[0.82] tracking-[-0.05em]"
            style={{
              color: critical
                ? "var(--live)"
                : urgent
                ? "var(--urgent)"
                : "var(--text)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {String(whole).padStart(2, "0")}
          </div>
          <p
            className="mt-1 text-[11px] font-bold uppercase tracking-[0.2em]"
            style={{ color: "var(--text-faint)" }}
          >
            seconds
          </p>
        </div>
      </div>
    </section>
  );
}
