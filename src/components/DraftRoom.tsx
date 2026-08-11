"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LeadCard } from "./LeadCard";
import { FitLegend } from "./FitLegend";
import { PickClock, useSecondsLeft } from "./PickClock";
import { DraftOrderRail } from "./DraftOrderRail";
import { CommentaryBar } from "./CommentaryBar";
import { IconBot } from "./Icons";
import { botDecide, botThinkTimeMs } from "@/lib/bots";
import { leadsByRep, repOnClock, roundOf } from "@/lib/draft";
import { sortForRep } from "@/lib/fit";
import { inkOn, initials, tint } from "@/lib/repColors";
import { sfx } from "@/lib/sound";
import { announce, stopAnnouncing } from "@/lib/speech";
import type { DraftState, Lead, PickResult } from "@/lib/types";
import type { UseDraft } from "@/lib/useDraft";

const REJECTION: Record<string, string> = {
  already_claimed: "Too slow — somebody else got there first.",
  not_your_turn: "Not your pick.",
  not_live: "The draft is not running.",
  stale_pick: "That pick already went through.",
  no_lead: "That lead is not on this board.",
  no_session: "Lost the room. Refreshing.",
  no_rep_on_clock: "Nobody is on the clock.",
  not_expired: "There is still time on the clock.",
};

export function DraftRoom({
  draft,
  meId,
  isHost,
  commentaryPending = false,
}: {
  draft: UseDraft;
  meId: string | null;
  isHost: boolean;
  /** The desk lives above this component — see useCommentary(). */
  commentaryPending?: boolean;
}) {
  const state = draft.state as DraftState;
  const { session, leads, reps, commentary } = state;

  // These are stable across renders; the timers below are keyed on them, so
  // pulling them out keeps a re-render from cancelling a pending bot pick.
  const { claim, expire, clockOffset } = draft;

  const me = useMemo(
    () => reps.find((r) => r.id === meId) ?? null,
    [reps, meId]
  );
  const onClock = repOnClock(state);
  const isMyTurn = Boolean(me && onClock && onClock.id === me.id);
  const secondsLeft = useSecondsLeft(session, clockOffset);
  const round = roundOf(session.current_pick, session.roster_size);

  const [toast, setToast] = useState<string | null>(null);
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);

  // Latest state for the bot timer, which fires long after its render.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const board = useMemo(() => sortForRep(leads, me), [leads, me]);
  const myLeads = useMemo(
    () => (me ? leadsByRep(state, me.id) : []),
    [state, me]
  );
  const remaining = leads.filter((l) => !l.claimed_by).length;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200);
  }, []);

  const handleResult = useCallback(
    (result: PickResult) => {
      if (!result.ok) {
        showToast(REJECTION[result.reason] ?? "That pick did not go through.");
      }
      return result;
    },
    [showToast]
  );

  const claimLead = useCallback(
    async (lead: Lead) => {
      if (!me || !isMyTurn) return;
      setPendingLeadId(lead.id);
      const result = await claim(lead.id, me.id);
      setPendingLeadId(null);
      handleResult(result);
    },
    [claim, me, isMyTurn, handleResult]
  );

  const pass = useCallback(async () => {
    if (!me || !isMyTurn) return;
    setPendingLeadId("pass");
    const result = await claim(null, me.id);
    setPendingLeadId(null);
    handleResult(result);
  }, [claim, me, isMyTurn, handleResult]);

  // ── sound ───────────────────────────────────────────────────────────────
  const prevPickCount = useRef(state.picks.length);
  const prevStatus = useRef(session.status);
  const announcedTurn = useRef(-1);

  useEffect(() => {
    if (prevStatus.current !== "live" && session.status === "live") {
      sfx.reveal();
    }
    prevStatus.current = session.status;
  }, [session.status]);

  useEffect(() => {
    if (state.picks.length > prevPickCount.current) {
      const last = state.picks[state.picks.length - 1];
      if (last?.was_auto) sfx.buzzer();
      else sfx.click();
    }
    prevPickCount.current = state.picks.length;
  }, [state.picks]);

  useEffect(() => {
    if (isMyTurn && announcedTurn.current !== session.current_pick) {
      announcedTurn.current = session.current_pick;
      sfx.yourTurn();
    }
  }, [isMyTurn, session.current_pick]);

  // ── the announcer ───────────────────────────────────────────────────────
  // Every client reads every line, so the room hears the same call. The
  // server caches by text, so N viewers cost one synthesis.
  useEffect(() => {
    const latest = commentary[commentary.length - 1];
    if (latest) announce(latest.text);
  }, [commentary]);

  useEffect(() => stopAnnouncing, []);

  // ── the clock expiring ──────────────────────────────────────────────────
  // Any client may fire this; expire_pick() is idempotent and checks the
  // server-side deadline itself. The host goes first, everyone else backs
  // off, so a rep who closed their browser cannot stall the draft.
  const expiredFor = useRef(-1);

  useEffect(() => {
    if (session.status !== "live" || !session.pick_deadline) return;
    const pickNo = session.current_pick;
    const deadline = new Date(session.pick_deadline).getTime();
    const backoff = isHost ? 300 : 1800 + (me?.draft_position ?? 1) * 250;
    const wait = deadline - (Date.now() + clockOffset) + backoff;

    const id = setTimeout(
      () => {
        if (expiredFor.current === pickNo) return;
        expiredFor.current = pickNo;
        void expire(pickNo);
      },
      Math.max(0, wait)
    );
    return () => clearTimeout(id);
  }, [
    session.status,
    session.pick_deadline,
    session.current_pick,
    expire,
    clockOffset,
    isHost,
    me?.draft_position,
  ]);

  // ── bots ────────────────────────────────────────────────────────────────
  // Driven by the host client only, so six bots do not each get picked six
  // times over. A randomised think time keeps it from feeling instant.
  const botActedFor = useRef(-1);

  useEffect(() => {
    if (!isHost || session.status !== "live") return;
    const bot = repOnClock(stateRef.current);
    if (!bot?.is_bot || !bot.bot_personality) return;

    const pickNo = session.current_pick;
    if (botActedFor.current === pickNo) return;
    botActedFor.current = pickNo;

    // Always leave the clock a couple of seconds of room, so a slow bot
    // still gets auto-picked rather than deadlocking.
    const think = Math.min(
      botThinkTimeMs(bot.bot_personality),
      session.seconds_per_pick * 1000 - 3000
    );

    const id = setTimeout(() => {
      const now = stateRef.current;
      if (now.session.current_pick !== pickNo || now.session.status !== "live") {
        return;
      }
      const decision = botDecide(
        bot.bot_personality!,
        now.leads,
        roundOf(pickNo, now.session.roster_size)
      );
      void claim(decision.leadId, bot.id);
    }, Math.max(800, think));

    return () => clearTimeout(id);
  }, [
    isHost,
    session.status,
    session.current_pick,
    session.seconds_per_pick,
    claim,
  ]);

  return (
    <>
      <PickClock
        rep={onClock}
        secondsLeft={secondsLeft}
        totalSeconds={session.seconds_per_pick}
        pickNumber={session.current_pick}
        round={round}
        rounds={session.rounds}
        isMe={isMyTurn}
        onPass={pass}
        passing={pendingLeadId === "pass"}
      />

      <DraftOrderRail state={state} meId={meId} />

      <div className="mx-auto grid max-w-[1600px] gap-6 px-6 py-6 xl:grid-cols-[1fr_290px]">
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-black tracking-[-0.025em]">
                The board
              </h2>
              <p
                className="mt-0.5 text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                <strong className="tnum">{remaining}</strong> unclaimed of{" "}
                {leads.length}
                {me && (
                  <>
                    {" · "}sorted for you
                    {me.pref_industries.length
                      ? ` (${me.pref_industries.join(", ")})`
                      : ""}
                  </>
                )}
              </p>
            </div>
            <div className="w-full max-w-2xl">
              <FitLegend compact />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {board.map((lead, i) => {
              const claimant = lead.claimed_by
                ? reps.find((r) => r.id === lead.claimed_by) ?? null
                : null;
              // Only an industry match earns the badge. Deal size still feeds
              // the sort, but badging on it too lights up half the board and
              // the marker stops meaning anything.
              const matches = Boolean(me?.pref_industries.includes(lead.industry));
              return (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  claimant={claimant}
                  rank={i + 1}
                  interactive={isMyTurn}
                  matchesProfile={matches && !lead.claimed_by}
                  pending={pendingLeadId === lead.id}
                  onClaim={claimLead}
                />
              );
            })}
          </div>
        </section>

        {/* Stays with you as the board scrolls — the point of a broadcast
            layout is that the score is always on screen. */}
        <aside className="space-y-4 xl:sticky xl:top-[124px] xl:self-start">
          <div
            className="rounded-xl p-4"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "var(--text-faint)" }}
            >
              Your board
            </p>
            {myLeads.length === 0 ? (
              <p
                className="mt-2 text-[12px]"
                style={{ color: "var(--text-muted)" }}
              >
                Nothing yet.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {myLeads.map((l) => (
                  <li key={l.id} className="flex items-baseline gap-2">
                    <span
                      className="tnum shrink-0 text-[10px] font-bold"
                      style={{ color: "var(--text-faint)" }}
                    >
                      {l.claimed_at_pick}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-bold">
                        {l.company}
                      </span>
                      <span
                        className="tnum block text-[10.5px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {l.fit_low}–{l.fit_high} · {l.seats.toLocaleString()}{" "}
                        seats
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div
            className="rounded-xl p-4"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "var(--text-faint)" }}
            >
              The room
            </p>
            <ul className="mt-2 space-y-1.5">
              {reps.map((r) => {
                const count = leads.filter((l) => l.claimed_by === r.id).length;
                const here = r.is_bot || draft.present.has(r.id);
                const up = onClock?.id === r.id;
                return (
                  <li
                    key={r.id}
                    className="flex items-center gap-2 rounded-md px-1.5 py-1"
                    style={{
                      background: up ? tint(r.color, 0.14) : "transparent",
                    }}
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[8.5px] font-bold"
                      style={{ background: r.color, color: inkOn(r.color) }}
                    >
                      {initials(r.name)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">
                      {r.id === meId ? "You" : r.name}
                    </span>
                    {r.is_bot && (
                      <IconBot
                        width={11}
                        height={11}
                        style={{ color: "var(--text-faint)" }}
                      />
                    )}
                    {!here && !r.is_bot && (
                      <span
                        className="text-[9px] font-bold uppercase"
                        style={{ color: "var(--text-faint)" }}
                        title="Not connected — the clock still runs"
                      >
                        away
                      </span>
                    )}
                    <span
                      className="tnum shrink-0 text-[11px] font-bold"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {count}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>

      <CommentaryBar commentary={commentary} pending={commentaryPending} />

      {toast && (
        <div
          className="ww-rise fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2.5 text-[13px] font-semibold"
          style={{
            background: "var(--live)",
            color: "#fff",
            boxShadow: "var(--shadow-lift)",
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
