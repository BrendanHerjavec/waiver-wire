/**
 * Dry-run a whole draft without Supabase.
 *
 *   npm run simulate
 *
 * This exercises the parts of the system that do not need a database: the
 * snake order, the personalised board sort, bot decisions, auto-pick on a
 * blown clock, passes, the undrafted list, and the CSV export. It also
 * reimplements the make_pick guard rails in TypeScript so the transaction's
 * rejection behaviour can be checked — the real guarantee is the FOR UPDATE
 * lock in Postgres, but this catches logic errors before a browser is open.
 */

import { LEAD_CATALOG } from "../src/lib/leadCatalog";
import { BOT_FILL_ORDER, BOT_NAMES, botDecide } from "../src/lib/bots";
import { snakePosition, roundOf, undrafted } from "../src/lib/draft";
import { bestByFit, sortForRep, fitMid, fitWidth } from "../src/lib/fit";
import { colorForPosition } from "../src/lib/repColors";
import { buildCsv } from "../src/lib/csv";
import { randomProfile, profileToColumns } from "../src/lib/profiles";
import type { DraftState, Lead, Pick, Rep, Session } from "../src/lib/types";

const ROUNDS = 3;
const ROSTER = 6;
const SESSION_ID = "sim";

function build(): DraftState {
  const session: Session = {
    id: SESSION_ID,
    code: "SIM1",
    status: "live",
    rounds: ROUNDS,
    seconds_per_pick: 30,
    roster_size: ROSTER,
    current_pick: 1,
    pick_deadline: null,
    host_rep_id: null,
    created_at: new Date(0).toISOString(),
  };

  const humans = ["Brendan", "Priya"];
  const used = new Set<string>();
  const reps: Rep[] = Array.from({ length: ROSTER }, (_, i) => {
    const position = i + 1;
    const isBot = position > humans.length;
    const personality = isBot
      ? BOT_FILL_ORDER[(position - humans.length - 1) % BOT_FILL_ORDER.length]
      : null;
    const botName = personality
      ? BOT_NAMES[personality].find((n) => !used.has(n)) ?? `Bot ${position}`
      : "";
    if (botName) used.add(botName);
    return {
      id: `rep-${position}`,
      session_id: SESSION_ID,
      name: isBot ? botName : humans[i],
      color: colorForPosition(position),
      draft_position: position,
      is_bot: isBot,
      bot_personality: personality,
      connected: true,
      ...profileToColumns(randomProfile()),
      created_at: new Date(0).toISOString(),
    };
  });

  const leads: Lead[] = LEAD_CATALOG.map((l, i) => ({
    ...l,
    id: `lead-${i}`,
    session_id: SESSION_ID,
    claimed_by: null,
    claimed_at_pick: null,
    created_at: new Date(0).toISOString(),
  }));

  return { session, reps, leads, picks: [], commentary: [] };
}

type PickOutcome =
  | { ok: true }
  | { ok: false; reason: string };

/** Mirrors make_pick() in supabase/schema.sql. */
function makePick(
  state: DraftState,
  repId: string,
  leadId: string | null,
  wasAuto: boolean
): PickOutcome {
  const { session } = state;
  if (session.status !== "live") return { ok: false, reason: "not_live" };

  const total = session.roster_size * session.rounds;
  const position = snakePosition(session.current_pick, session.roster_size);
  const onClock = state.reps.find((r) => r.draft_position === position);
  if (!onClock) return { ok: false, reason: "no_rep_on_clock" };
  if (onClock.id !== repId) return { ok: false, reason: "not_your_turn" };

  if (leadId) {
    const lead = state.leads.find((l) => l.id === leadId);
    if (!lead) return { ok: false, reason: "no_lead" };
    if (lead.claimed_by) return { ok: false, reason: "already_claimed" };
    lead.claimed_by = repId;
    lead.claimed_at_pick = session.current_pick;
  }

  const pick: Pick = {
    id: `pick-${session.current_pick}`,
    session_id: SESSION_ID,
    pick_number: session.current_pick,
    rep_id: repId,
    lead_id: leadId,
    was_auto: wasAuto,
    created_at: new Date(0).toISOString(),
  };
  state.picks.push(pick);

  session.current_pick += 1;
  if (session.current_pick > total) session.status = "complete";
  return { ok: true };
}

function bar(l: Lead) {
  const W = 28;
  const lo = Math.round((l.fit_low / 100) * W);
  const hi = Math.round((l.fit_high / 100) * W);
  let out = "";
  for (let i = 0; i < W; i++) out += i >= lo && i <= hi ? "█" : "·";
  return out;
}

function main() {
  const state = build();
  const failures: string[] = [];

  console.log("\n── Simulated draft ───────────────────────────────────────\n");
  console.log(
    "  " +
      state.reps
        .map(
          (r) =>
            `${r.draft_position}. ${r.name}${r.is_bot ? ` (${r.bot_personality})` : ""}`
        )
        .join("   ")
  );
  console.log("");

  const total = ROSTER * ROUNDS;

  while (state.session.status === "live") {
    const pickNo = state.session.current_pick;
    const round = roundOf(pickNo, ROSTER);
    const position = snakePosition(pickNo, ROSTER)!;
    const rep = state.reps.find((r) => r.draft_position === position)!;

    let leadId: string | null = null;
    let auto = false;

    if (pickNo === 12) {
      // Engineered: somebody lets the clock run out in round two, so the
      // auto-pick path gets exercised.
      leadId = bestByFit(state.leads)?.id ?? null;
      auto = true;
    } else if (rep.is_bot) {
      leadId = botDecide(rep.bot_personality!, state.leads, round).leadId;
    } else {
      // A human takes the top of their own personalised board.
      const mine = sortForRep(state.leads, rep).filter((l) => !l.claimed_by);
      leadId = mine[0]?.id ?? null;
    }

    const result = makePick(state, rep.id, leadId, auto);
    if (!result.ok) {
      failures.push(`pick ${pickNo} was rejected: ${result.reason}`);
      break;
    }

    const lead = leadId ? state.leads.find((l) => l.id === leadId)! : null;
    console.log(
      `  R${round} #${String(pickNo).padStart(2)}  ${rep.name.padEnd(16)}` +
        (lead
          ? `${bar(lead)}  ${lead.company}${auto ? "  [clock expired]" : ""}`
          : `${" ".repeat(28)}  — passed —`)
    );
  }

  // ── the double-click race ───────────────────────────────────────────────
  const race = build();
  const target = race.leads.find((l) => l.company === "Northwind Analytics")!;
  const first = race.reps[0];
  const second = race.reps[1];

  const a = makePick(race, first.id, target.id, false); // on the clock
  const b = makePick(race, first.id, target.id, false); // same rep, second tab
  const c = makePick(race, second.id, target.id, false); // a different rep

  console.log("\n  Two clients, one card:");
  console.log(`    first click   → ${a.ok ? "claimed" : `rejected (${a.reason})`}`);
  console.log(`    same rep, 2nd → ${b.ok ? "claimed" : `rejected (${b.reason})`}`);
  console.log(`    other rep     → ${c.ok ? "claimed" : `rejected (${c.reason})`}`);

  const claims = [a, b, c].filter((r) => r.ok).length;
  if (claims !== 1) failures.push(`expected exactly one claim, got ${claims}`);
  if (race.leads.filter((l) => l.claimed_by === first.id).length !== 1) {
    failures.push("the winning rep did not end up with exactly one lead");
  }

  // ── results ─────────────────────────────────────────────────────────────
  const left = undrafted(state);
  const weakLeft = left.filter((l) => fitMid(l) <= 20);
  const flyer = state.leads.find((l) => l.company === "Silverline Freight")!;

  console.log("\n  Undrafted:");
  for (const l of [...left].sort((x, y) => fitMid(y) - fitMid(x))) {
    console.log(
      `    ${bar(l)}  ${l.company.padEnd(26)} ${String(l.seats).padStart(5)} seats`
    );
  }

  const csv = buildCsv(state);
  const lines = csv.split("\r\n");
  const cols = lines[0].split(",").length;
  const ragged = lines.findIndex(
    (l, i) => i > 0 && l.split(",").length < cols - 0
  );

  console.log("\n  Checks");
  const check = (label: string, pass: boolean, detail = "") => {
    console.log(`    ${pass ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
    if (!pass) failures.push(label);
  };

  check("every pick was recorded", state.picks.length === total, `${state.picks.length}/${total}`);
  check("the draft reached its end", state.session.status === "complete");
  check(
    "the clock produced an auto-pick",
    state.picks.some((p) => p.was_auto)
  );
  check(
    "at least four genuinely weak leads went undrafted",
    weakLeft.length >= 4,
    `${weakLeft.length} of ${left.length} undrafted`
  );
  check(
    "the flyer survived round one",
    flyer.claimed_at_pick === null || flyer.claimed_at_pick > ROSTER,
    flyer.claimed_at_pick
      ? `taken at pick ${flyer.claimed_at_pick} (width ${fitWidth(flyer)})`
      : "went undrafted"
  );
  check(
    "the two locks went in the first round",
    ["Northwind Analytics", "Cobalt Ledger"].every((c) => {
      const l = state.leads.find((x) => x.company === c)!;
      return l.claimed_at_pick !== null && l.claimed_at_pick <= ROSTER;
    })
  );
  check("the CSV has one header and no ragged rows", ragged === -1);
  check(
    "the CSV covers every lead plus every pass",
    lines.length - 1 ===
      state.leads.length + state.picks.filter((p) => !p.lead_id).length,
    `${lines.length - 1} rows`
  );

  if (failures.length) {
    console.error(`\n  ✗ ${failures.length} check(s) failed\n`);
    process.exit(1);
  }
  console.log("\n  All checks passed.\n");
}

main();
