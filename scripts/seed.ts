/**
 * Seed script.
 *
 *   npm run seed          create a fresh session in Supabase and print the code
 *   npm run seed -- --dry print the board and the audit, touch nothing
 *
 * The board itself lives in src/lib/leadCatalog.ts so the app and this script
 * can never drift apart.
 */

import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { LEAD_CATALOG, auditCatalog } from "../src/lib/leadCatalog";
import { makeRoomCode } from "../src/lib/roomCode";
import { fitMid, fitWidth, riskBand } from "../src/lib/fit";
import type { SeedLead } from "../src/lib/types";

config({ path: ".env.local" });

const DRY = process.argv.includes("--dry");

const RAIL = 46; // characters wide

function railFor(lead: SeedLead) {
  const lo = Math.round((lead.fit_low / 100) * RAIL);
  const hi = Math.round((lead.fit_high / 100) * RAIL);
  let out = "";
  for (let i = 0; i < RAIL; i++) {
    out += i >= lo && i <= hi ? "█" : "·";
  }
  return out;
}

function printBoard() {
  const sorted = [...LEAD_CATALOG].sort((a, b) => fitMid(b) - fitMid(a));
  console.log("");
  console.log("  FIT RANGE".padEnd(RAIL + 3) + "MID  WIDTH  SEATS  COMPANY");
  console.log("  " + "─".repeat(RAIL + 44));
  for (const l of sorted) {
    console.log(
      "  " +
        railFor(l) +
        "  " +
        String(Math.round(fitMid(l))).padStart(3) +
        "  " +
        String(fitWidth(l)).padStart(5) +
        "  " +
        String(l.seats).padStart(5) +
        "  " +
        l.company +
        `  (${riskBand(l)})`
    );
  }
  console.log("");
}

function printAudit() {
  const a = auditCatalog();
  console.log(`  ${a.total} leads in the catalog`);
  console.log(
    `  Moment 1 — first-round locks (${a.locks.length}): ` +
      a.locks.map((l) => l.company).join(", ")
  );
  console.log(
    `  Moment 2 — flyers, wide band + real seat count (${a.flyers.length}): ` +
      a.flyers.map((l) => `${l.company} [${l.fit_low}-${l.fit_high}, ${l.seats} seats]`).join(", ")
  );
  console.log(
    `  Moment 3 — plausibly undrafted (${a.weak.length}): ` +
      a.weak.map((l) => l.company).join(", ")
  );

  const problems: string[] = [];
  if (a.locks.length < 1) problems.push("no obvious first-round lock");
  if (a.flyers.length < 1) problems.push("no extreme gamble");
  if (a.weak.length < 4) problems.push("fewer than four genuinely weak leads");
  if (problems.length) {
    console.error("\n  ✗ catalog audit failed: " + problems.join("; "));
    process.exit(1);
  }
  console.log("  ✓ all three demo moments present\n");
}

async function main() {
  console.log("\n── Waiver Wire seed ──────────────────────────────────────");
  printBoard();
  printAudit();

  if (DRY) {
    console.log("  --dry, nothing written.\n");
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error(
      "  Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local.\n" +
        "  Run with --dry to preview the board without Supabase.\n"
    );
    process.exit(1);
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const code = makeRoomCode();
  const { data: session, error: sErr } = await supabase
    .from("ww_sessions")
    .insert({ code, rounds: 3, seconds_per_pick: 30 })
    .select()
    .single();

  if (sErr) {
    console.error("  Could not create session:", sErr.message);
    console.error("  Has supabase/schema.sql been run against this project?\n");
    process.exit(1);
  }

  const { error: lErr } = await supabase
    .from("ww_leads")
    .insert(LEAD_CATALOG.map((l) => ({ ...l, session_id: session.id })));

  if (lErr) {
    console.error("  Could not insert leads:", lErr.message);
    process.exit(1);
  }

  console.log(`  Session created.  ROOM CODE: ${code}`);
  console.log(`  ${LEAD_CATALOG.length} leads on the board.`);
  console.log(`  Host it at /session/${code}\n`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
