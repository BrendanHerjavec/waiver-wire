import type { DraftState, Lead, Rep, Session } from "./types";

/** Mirrors snake_position() in supabase/schema.sql. Keep the two in step. */
export function snakePosition(pick: number, roster: number): number | null {
  if (roster <= 0) return null;
  const idx = (pick - 1) % roster;
  const forward = Math.floor((pick - 1) / roster) % 2 === 0;
  return forward ? idx + 1 : roster - idx;
}

export function roundOf(pick: number, roster: number) {
  if (roster <= 0) return 1;
  return Math.floor((pick - 1) / roster) + 1;
}

export function pickInRound(pick: number, roster: number) {
  if (roster <= 0) return 1;
  return ((pick - 1) % roster) + 1;
}

export function totalPicks(session: Session) {
  return session.roster_size * session.rounds;
}

export function repOnClock(state: DraftState): Rep | null {
  const { session, reps } = state;
  if (session.status !== "live") return null;
  const pos = snakePosition(session.current_pick, session.roster_size);
  if (pos == null) return null;
  return reps.find((r) => r.draft_position === pos) ?? null;
}

/** The full snake order as a flat list of positions, for the order rail. */
export function draftOrder(session: Session): number[] {
  const out: number[] = [];
  for (let p = 1; p <= totalPicks(session); p++) {
    const pos = snakePosition(p, session.roster_size);
    if (pos != null) out.push(pos);
  }
  return out;
}

export function leadsByRep(state: DraftState, repId: string): Lead[] {
  return state.leads
    .filter((l) => l.claimed_by === repId)
    .sort((a, b) => (a.claimed_at_pick ?? 0) - (b.claimed_at_pick ?? 0));
}

export function undrafted(state: DraftState): Lead[] {
  return state.leads.filter((l) => !l.claimed_by);
}

export function repById(state: DraftState, id: string | null | undefined) {
  if (!id) return null;
  return state.reps.find((r) => r.id === id) ?? null;
}
