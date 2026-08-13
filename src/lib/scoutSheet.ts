import { confidence, fitMid, fitWidth, knownCount } from "./fit";
import { leadsByRep } from "./draft";
import type { DraftState, Lead, Rep } from "./types";

/**
 * The post-draft scout sheet.
 *
 * A combine sheet is a joke about framing, not about data — so every number on
 * this thing is derived from something the draft actually recorded, and the
 * only invented quantity is the grade, which is invented on purpose and to a
 * fixed formula so people can argue with it instead of shrugging at it.
 */

export interface Measurable {
  label: string;
  value: string;
  /** What the number really is. Keeps the joke honest. */
  caption: string;
}

export interface Award {
  label: string;
  value: string;
  note: string;
}

export interface ScoutSheet {
  rep: Rep;
  roster: Lead[];
  seats: number;
  passes: number;
  autos: number;
  industries: string;
  measurables: Measurable[];
  grade: string;
  awards: Award[];
  report: string;
}

/** Leads still on the board when pick `n` was made. */
function availableAt(leads: Lead[], n: number) {
  return leads.filter(
    (l) => l.claimed_at_pick === null || l.claimed_at_pick >= n
  );
}

/**
 * How much better than the rest of the board was this pick, at the moment it
 * was made? Positive means they took something above what was left.
 */
function valueOver(leads: Lead[], lead: Lead) {
  const n = lead.claimed_at_pick ?? 1;
  const pool = availableAt(leads, n).filter((l) => l.id !== lead.id);
  if (pool.length === 0) return 0;
  const mean = pool.reduce((t, l) => t + fitMid(l), 0) / pool.length;
  return fitMid(lead) - mean;
}

/** Seconds a rep left on the clock, averaged. Null when nothing is timeable. */
function avgOnTheClock(state: DraftState, repId: string): number | null {
  const ordered = [...state.picks].sort((a, b) => a.pick_number - b.pick_number);
  const gaps: number[] = [];

  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i].rep_id !== repId) continue;
    const t = new Date(ordered[i].created_at).getTime();
    const prev = new Date(ordered[i - 1].created_at).getTime();
    const secs = (t - prev) / 1000;
    // A skipped draft writes every remaining pick in the same millisecond, and
    // a tab left open overnight writes one absurd gap. Neither is a think time.
    if (secs >= 0.4 && secs <= 120) gaps.push(secs);
  }

  if (gaps.length === 0) return null;
  return gaps.reduce((t, g) => t + g, 0) / gaps.length;
}

/** A raw score per rep, curved into letters across the room. */
function rawScore(state: DraftState, rep: Rep): number {
  const mine = leadsByRep(state, rep.id);
  const theirPicks = state.picks.filter((p) => p.rep_id === rep.id);
  if (mine.length === 0) return 0;

  const quality = mine.reduce((t, l) => t + fitMid(l), 0) / mine.length;
  const value = mine.reduce((t, l) => t + valueOver(state.leads, l), 0) / mine.length;
  const certainty = mine.reduce((t, l) => t + confidence(l), 0) / mine.length;

  const passes = theirPicks.filter((p) => !p.lead_id).length;
  const autos = theirPicks.filter((p) => p.was_auto).length;

  return quality + value * 0.8 + certainty * 8 - passes * 4 - autos * 2;
}

const LADDER = ["A", "A−", "B+", "B", "B−", "C+", "C", "C−", "D+", "D"];

function gradeFor(state: DraftState, repId: string): string {
  const ranked = [...state.reps]
    .map((r) => ({ id: r.id, score: rawScore(state, r) }))
    .sort((a, b) => b.score - a.score);
  const rank = ranked.findIndex((r) => r.id === repId);
  if (rank < 0) return "B";
  return LADDER[Math.min(rank, LADDER.length - 1)];
}

function industryLine(roster: Lead[]): string {
  const counts = new Map<string, number>();
  for (const l of roster) counts.set(l.industry, (counts.get(l.industry) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, n]) => (n > 1 ? `${name} ×${n}` : name))
    .join(" · ");
}

/**
 * Three awards, three different leads.
 *
 * Each one is handed out from what is left after the previous, because a sheet
 * that gives Best Value, Safest Hands and Biggest Haul all to the same company
 * looks like the generator gave up. A short roster gets fewer awards rather
 * than repeats.
 */
function buildAwards(state: DraftState, rep: Rep, roster: Lead[]): Award[] {
  const awards: Award[] = [];
  const taken = new Set<string>();
  const free = () => roster.filter((l) => !taken.has(l.id));

  const give = (label: string, lead: Lead | undefined, note: string) => {
    if (!lead || awards.length >= 3) return;
    taken.add(lead.id);
    awards.push({ label, value: lead.company, note });
  };

  const steal = [...free()].sort(
    (a, b) => valueOver(state.leads, b) - valueOver(state.leads, a)
  )[0];
  if (steal) {
    give(
      "Best value",
      steal,
      `taken at ${steal.claimed_at_pick}, ${Math.round(
        valueOver(state.leads, steal)
      )} points above the rest of the board`
    );
  }

  // Only call it a swing if it actually was one. Handing "biggest gamble" to a
  // twenty-point band on a sheet whose write-up says nobody gambled makes the
  // page argue with itself.
  const swing = [...free()].sort((a, b) => fitWidth(b) - fitWidth(a))[0];
  if (swing && fitWidth(swing) >= 34) {
    give(
      "Biggest swing",
      swing,
      `${fitWidth(swing)}-point band, and they took it anyway`
    );
  } else {
    const safest = [...free()].sort((a, b) => fitWidth(a) - fitWidth(b))[0];
    if (safest) {
      give(
        "Safest hands",
        safest,
        `${fitWidth(safest)}-point band — nothing left to chance`
      );
    }
  }

  // Last slot goes to whichever is actually true of what remains.
  const lastPick = [...state.picks]
    .filter((p) => p.lead_id)
    .sort((a, b) => b.pick_number - a.pick_number)[0];
  const mrIrrelevant =
    lastPick && lastPick.rep_id === rep.id
      ? free().find((l) => l.id === lastPick.lead_id)
      : undefined;

  if (mrIrrelevant) {
    give("Mr. Irrelevant", mrIrrelevant, "the very last name off the board");
  } else {
    const biggest = [...free()].sort((a, b) => b.seats - a.seats)[0];
    if (biggest) {
      give(
        "Biggest haul",
        biggest,
        `${biggest.seats.toLocaleString()} seats in a single pick`
      );
    }
  }

  return awards;
}

function buildReport(
  state: DraftState,
  rep: Rep,
  roster: Lead[],
  awards: Award[],
  grade: string,
  autos: number,
  passes: number
): string {
  const first = rep.name.split(" ")[0];
  if (roster.length === 0) {
    return `${first} left this draft with nothing. Every slot passed, every lead let go. There is a version of that which is discipline and a version which is a rep who never opened the board, and this sheet cannot tell you which.`;
  }

  const lines: string[] = [];
  const quality = roster.reduce((t, l) => t + fitMid(l), 0) / roster.length;
  const widest = [...roster].sort((a, b) => fitWidth(b) - fitWidth(a))[0];
  const certainty = roster.reduce((t, l) => t + confidence(l), 0) / roster.length;

  if (grade.startsWith("A")) {
    lines.push(
      `The best board in the room, and it did not happen by accident. ${first} came away with ${roster.length} lead${roster.length === 1 ? "" : "s"} averaging ${Math.round(quality)} on the fit scale.`
    );
  } else if (grade.startsWith("B")) {
    lines.push(
      `A solid, unspectacular draft. ${first} took ${roster.length} lead${roster.length === 1 ? "" : "s"} at an average fit of ${Math.round(quality)} and did not do anything they will have to explain.`
    );
  } else {
    lines.push(
      `This one will be reviewed. ${first} finished with an average fit of ${Math.round(quality)}, which is the wrong end of this room.`
    );
  }

  if (awards[0]) {
    lines.push(`${awards[0].value} is the pick of the class — ${awards[0].note}.`);
  }

  if (fitWidth(widest) >= 40) {
    lines.push(
      `${widest.company} is the one that decides this class. ${fitWidth(widest)} points of uncertainty is a lot of rope, and nobody finds out for a quarter.`
    );
  } else if (certainty > 0.7) {
    lines.push(
      `Not a gamble anywhere on the sheet. Every lead here was qualified before it was taken, which is either discipline or a lack of nerve.`
    );
  }

  if (autos > 0) {
    lines.push(
      `${autos} pick${autos === 1 ? " was" : "s were"} made by the clock rather than by ${first}, which is the one thing on this sheet that is not a strategy.`
    );
  } else if (passes > 0) {
    lines.push(
      `${passes} pass${passes === 1 ? "" : "es"} on the record. They wanted the slot clean more than they wanted a logo.`
    );
  }

  return lines.join(" ");
}

export function buildScoutSheet(
  state: DraftState,
  repId: string
): ScoutSheet | null {
  const rep = state.reps.find((r) => r.id === repId);
  if (!rep) return null;

  const roster = leadsByRep(state, rep.id);
  const theirPicks = state.picks.filter((p) => p.rep_id === rep.id);
  const passes = theirPicks.filter((p) => !p.lead_id).length;
  const autos = theirPicks.filter((p) => p.was_auto).length;
  const seats = roster.reduce((t, l) => t + l.seats, 0);

  const clock = avgOnTheClock(state, rep.id);
  const ceiling = roster.length
    ? Math.max(...roster.map((l) => l.fit_high))
    : 0;
  const broad = roster.length
    ? Math.max(...roster.map((l) => fitWidth(l)))
    : 0;
  const filled = roster.length
    ? Math.round(
        (roster.reduce((t, l) => t + knownCount(l), 0) / (roster.length * 3)) * 100
      )
    : 0;

  const grade = gradeFor(state, rep.id);
  const awards = buildAwards(state, rep, roster);

  return {
    rep,
    roster,
    seats,
    passes,
    autos,
    industries: industryLine(roster) || "—",
    grade,
    awards,
    report: buildReport(state, rep, roster, awards, grade, autos, passes),
    measurables: [
      {
        label: "40 Time",
        value: clock === null ? "—" : clock.toFixed(1),
        caption: "avg seconds on the clock",
      },
      {
        label: "Vertical",
        value: String(ceiling),
        caption: "highest ceiling drafted",
      },
      {
        label: "Bench",
        value: String(Math.round(seats / 100)),
        caption: "seats drafted, in hundreds",
      },
      {
        label: "Broad",
        value: String(broad),
        caption: "widest gamble taken",
      },
      {
        label: "Wonderlic",
        value: String(filled),
        caption: "% of the file complete",
      },
    ],
  };
}
