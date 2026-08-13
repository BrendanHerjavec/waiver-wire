"use client";

import { useCallback, useMemo, useState } from "react";
import { LEAD_CATALOG } from "./leadCatalog";
import { BOT_FILL_ORDER, BOT_NAMES, botDecide } from "./bots";
import { analystLine } from "./analystLine";
import { bestByFit } from "./fit";
import { roundOf, snakePosition } from "./draft";
import { colorForPosition } from "./repColors";
import { profileToColumns, randomProfile } from "./profiles";
import type {
  BotPersonality,
  DraftState,
  Lead,
  PickResult,
  Rep,
  Session,
} from "./types";
import type { UseDraft } from "./useDraft";

/**
 * Demo mode: the whole draft, in memory, with no Supabase and no API key.
 *
 * It implements the same interface as useDraft() so every screen renders the
 * real components — the same board, clock, order rail and results. The pick
 * guards below mirror make_pick() in supabase/schema.sql clause for clause.
 *
 * What it deliberately does NOT do is stand in for the real thing: there is one
 * browser, so there is no concurrency to arbitrate and no transaction to prove.
 * That is exactly the job Postgres is here to do.
 */

export const DEMO_CODE = "DEMO";

function botRep(position: number, used: Set<string>, index: number): Rep {
  const style = BOT_FILL_ORDER[index % BOT_FILL_ORDER.length];
  const name =
    BOT_NAMES[style].find((n) => !used.has(n)) ??
    `${BOT_NAMES[style][0]} ${position}`;
  used.add(name);

  return {
    id: `rep-${position}`,
    session_id: "local",
    name,
    color: colorForPosition(position),
    draft_position: position,
    is_bot: true,
    bot_personality: style,
    connected: true,
    ...profileToColumns(randomProfile()),
    created_at: new Date().toISOString(),
  };
}

function freshState(hostName: string, bots: number): DraftState {
  const session: Session = {
    id: "local",
    code: DEMO_CODE,
    status: "lobby",
    rounds: 3,
    seconds_per_pick: 30,
    roster_size: 0,
    current_pick: 1,
    pick_deadline: null,
    host_rep_id: "rep-1",
    created_at: new Date().toISOString(),
  };

  const you: Rep = {
    id: "rep-1",
    session_id: "local",
    name: hostName,
    color: colorForPosition(1),
    draft_position: 1,
    is_bot: false,
    bot_personality: null,
    connected: true,
    // Give the demo player a patch so the personalised sort has something to
    // show — otherwise the board looks globally ranked and the feature is
    // invisible.
    ...profileToColumns({
      industries: ["Data Infrastructure", "Fintech"],
      seatBand: "mid",
    }),
    created_at: new Date().toISOString(),
  };

  const leads: Lead[] = LEAD_CATALOG.map((l, i) => ({
    ...l,
    id: `lead-${i}`,
    session_id: "local",
    claimed_by: null,
    claimed_at_pick: null,
    created_at: new Date().toISOString(),
  }));

  const used = new Set([you.name]);
  const reps: Rep[] = [you];
  for (let i = 0; i < bots; i++) {
    reps.push(botRep(reps.length + 1, used, i));
  }

  return { session, reps, leads, picks: [], commentary: [] };
}

/** Deep-ish clone so React sees a new object on every mutation. */
function clone(s: DraftState): DraftState {
  return {
    session: { ...s.session },
    reps: s.reps.map((r) => ({ ...r })),
    leads: s.leads.map((l) => ({ ...l })),
    picks: s.picks.map((p) => ({ ...p })),
    commentary: s.commentary.map((c) => ({ ...c })),
  };
}

/** Mirrors make_pick(). Returns the same result shape the RPC does. */
function applyPick(
  s: DraftState,
  repId: string,
  leadId: string | null,
  wasAuto: boolean,
  expectedPick: number | null
): PickResult {
  const { session } = s;
  if (session.status !== "live") return { ok: false, reason: "not_live" };

  const pickNo = session.current_pick;
  if (expectedPick !== null && expectedPick !== pickNo) {
    return { ok: false, reason: "stale_pick", current_pick: pickNo };
  }

  const total = session.roster_size * session.rounds;
  const position = snakePosition(pickNo, session.roster_size);
  const onClock = s.reps.find((r) => r.draft_position === position);
  if (!onClock) return { ok: false, reason: "no_rep_on_clock" };
  if (onClock.id !== repId) {
    return { ok: false, reason: "not_your_turn", on_the_clock: onClock.id };
  }

  if (leadId) {
    const lead = s.leads.find((l) => l.id === leadId);
    if (!lead) return { ok: false, reason: "no_lead" };
    if (lead.claimed_by) {
      return { ok: false, reason: "already_claimed", claimed_by: lead.claimed_by };
    }
    lead.claimed_by = repId;
    lead.claimed_at_pick = pickNo;
  }

  s.picks.push({
    id: `pick-${pickNo}`,
    session_id: "local",
    pick_number: pickNo,
    rep_id: repId,
    lead_id: leadId,
    was_auto: wasAuto,
    created_at: new Date().toISOString(),
  });

  const next = pickNo + 1;
  const complete = next > total;
  session.current_pick = next;
  if (complete) {
    session.status = "complete";
    session.pick_deadline = null;
  } else {
    session.pick_deadline = new Date(
      Date.now() + session.seconds_per_pick * 1000
    ).toISOString();
  }

  return {
    ok: true,
    pick_number: pickNo,
    rep_id: repId,
    lead_id: leadId,
    was_auto: wasAuto,
    complete,
    next_pick: next,
    next_position: complete ? null : snakePosition(next, session.roster_size),
  };
}

export interface UseLocalDraft extends UseDraft {
  /** Never null locally — the state exists before the first render. */
  state: DraftState;
  addBot: (personality?: BotPersonality, fillTo?: number) => void;
  removeBot: (repId: string) => void;
  reset: () => void;
  /** Fast-forward the rest of the draft. Demo only. */
  skipToEnd: () => void;
}

export function useLocalDraft(hostName = "You", bots = 5): UseLocalDraft {
  const [state, setState] = useState<DraftState>(() =>
    freshState(hostName, bots)
  );

  const mutate = useCallback((fn: (draft: DraftState) => void) => {
    setState((prev) => {
      const next = clone(prev);
      fn(next);
      return next;
    });
  }, []);

  const addBot = useCallback(
    (personality?: BotPersonality, fillTo?: number) => {
      mutate((s) => {
        if (s.session.status !== "lobby") return;
        const target = fillTo
          ? Math.min(Math.max(fillTo, s.reps.length), 8)
          : Math.min(s.reps.length + 1, 8);

        const used = new Set(s.reps.map((r) => r.name));
        let botsSoFar = s.reps.filter((r) => r.is_bot).length;

        while (s.reps.length < target) {
          const position = s.reps.length + 1;
          const style =
            personality ?? BOT_FILL_ORDER[botsSoFar % BOT_FILL_ORDER.length];
          const name =
            BOT_NAMES[style].find((n) => !used.has(n)) ??
            `${BOT_NAMES[style][0]} ${position}`;
          used.add(name);
          botsSoFar += 1;

          s.reps.push({
            id: `rep-${position}`,
            session_id: "local",
            name,
            color: colorForPosition(position),
            draft_position: position,
            is_bot: true,
            bot_personality: style,
            connected: true,
            ...profileToColumns(randomProfile()),
            created_at: new Date().toISOString(),
          });
        }
      });
    },
    [mutate]
  );

  const removeBot = useCallback(
    (repId: string) => {
      mutate((s) => {
        if (s.session.status !== "lobby") return;
        s.reps = s.reps.filter((r) => r.id !== repId);
        // Close the gap so draft positions stay 1..n.
        s.reps.forEach((r, i) => {
          r.draft_position = i + 1;
          r.color = colorForPosition(i + 1);
        });
      });
    },
    [mutate]
  );

  const start = useCallback(async () => {
    let result: { ok: boolean; reason?: string } = { ok: true };
    mutate((s) => {
      if (s.session.status !== "lobby") {
        result = { ok: false, reason: "not_in_lobby" };
        return;
      }
      if (s.reps.length < 2) {
        result = { ok: false, reason: "need_two_reps" };
        return;
      }
      s.session.status = "live";
      s.session.roster_size = s.reps.length;
      s.session.current_pick = 1;
      s.session.pick_deadline = new Date(
        Date.now() + s.session.seconds_per_pick * 1000
      ).toISOString();
    });
    return result;
  }, [mutate]);

  const claim = useCallback(
    async (leadId: string | null, repId: string, wasAuto = false) => {
      let result: PickResult = { ok: false, reason: "no_session" };
      mutate((s) => {
        result = applyPick(s, repId, leadId, wasAuto, null);
      });
      return result;
    },
    [mutate]
  );

  const expire = useCallback(
    async (pickNumber: number) => {
      let result: PickResult = { ok: false, reason: "no_session" };
      mutate((s) => {
        if (s.session.status !== "live") {
          result = { ok: false, reason: "not_live" };
          return;
        }
        if (s.session.current_pick !== pickNumber) {
          result = {
            ok: false,
            reason: "stale_pick",
            current_pick: s.session.current_pick,
          };
          return;
        }
        const deadline = s.session.pick_deadline
          ? new Date(s.session.pick_deadline).getTime()
          : 0;
        if (deadline && Date.now() < deadline - 500) {
          result = { ok: false, reason: "not_expired" };
          return;
        }
        const position = snakePosition(pickNumber, s.session.roster_size);
        const rep = s.reps.find((r) => r.draft_position === position);
        if (!rep) {
          result = { ok: false, reason: "no_rep_on_clock" };
          return;
        }
        const pick = bestByFit(s.leads);
        result = applyPick(s, rep.id, pick?.id ?? null, true, pickNumber);
      });
      return result;
    },
    [mutate]
  );

  /** No API key in demo mode, so the desk uses the written line. */
  const commentate = useCallback(
    async (pickNumber: number) => {
      mutate((s) => {
        if (s.commentary.some((c) => c.pick_number === pickNumber)) return;
        const pick = s.picks.find((p) => p.pick_number === pickNumber);
        if (!pick) return;
        const rep = s.reps.find((r) => r.id === pick.rep_id);
        if (!rep) return;

        s.commentary.push({
          id: `c-${pickNumber}`,
          session_id: "local",
          pick_number: pickNumber,
          text: analystLine({
            rep,
            lead: pick.lead_id
              ? s.leads.find((l) => l.id === pick.lead_id) ?? null
              : null,
            wasAuto: pick.was_auto,
            remaining: s.leads.filter((l) => !l.claimed_by),
            round: roundOf(pickNumber, s.session.roster_size),
            pickNumber,
            totalPicks: s.session.rounds * s.session.roster_size,
          }),
          created_at: new Date().toISOString(),
        });
      });
    },
    [mutate]
  );

  /**
   * Fast-forward the rest of the draft.
   *
   * For recording: play a handful of picks at full speed so the clock, the
   * board thinning and the analyst are all on camera, then jump to the results
   * rather than sitting through fifteen more.
   *
   * Bots decide with their usual personalities, so the final rosters look like
   * a draft that actually happened rather than a list sorted by fit. The
   * player's remaining slots go down as auto-picks, which is the truth — they
   * did not choose them — and the desk describes them that way.
   *
   * The whole fast-forward is one state update, so the session flips to
   * complete in the same commit. DraftRoom unmounts on that, taking the
   * announcer with it, and the skipped picks are written up silently: the
   * results transcript is complete, nobody has to listen to it.
   */
  const skipToEnd = useCallback(() => {
    mutate((s) => {
      // Bounded rather than while(true): a pick that cannot be applied would
      // otherwise spin here forever with the tab frozen.
      const total = s.session.roster_size * s.session.rounds;
      for (let guard = 0; guard <= total && s.session.status === "live"; guard++) {
        const pickNo = s.session.current_pick;
        const position = snakePosition(pickNo, s.session.roster_size);
        const rep = s.reps.find((r) => r.draft_position === position);
        if (!rep) break;

        const leadId =
          rep.is_bot && rep.bot_personality
            ? botDecide(
                rep.bot_personality,
                s.leads,
                roundOf(pickNo, s.session.roster_size)
              ).leadId
            : bestByFit(s.leads)?.id ?? null;

        if (!applyPick(s, rep.id, leadId, !rep.is_bot, pickNo).ok) break;
      }
    });
  }, [mutate]);

  const reset = useCallback(() => {
    setState(freshState(hostName, bots));
  }, [hostName, bots]);

  const noop = useCallback(async () => {}, []);
  const noopSync = useCallback(() => {}, []);

  const present = useMemo(() => new Set(["rep-1"]), []);

  return useMemo(
    () => ({
      state,
      present,
      error: null,
      loading: false,
      clockOffset: 0,
      lastEvent: null,
      refresh: noop,
      claim,
      expire,
      start,
      commentate,
      broadcast: noopSync,
      addBot,
      removeBot,
      reset,
      skipToEnd,
    }),
    [
      state,
      present,
      noop,
      noopSync,
      claim,
      expire,
      start,
      commentate,
      addBot,
      removeBot,
      reset,
      skipToEnd,
    ]
  );
}
