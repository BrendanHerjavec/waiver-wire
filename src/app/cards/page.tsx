"use client";

import { LeadCard } from "@/components/LeadCard";
import { FitLegend } from "@/components/FitLegend";
import { FitBand } from "@/components/FitBand";
import { DEMO_REPS, demoLead } from "@/lib/demoBoard";
import type { Lead } from "@/lib/types";

const [jordan, priya, marcus, elena] = DEMO_REPS;

/** Twelve cards, every state the board can be in. */
const CARDS: Array<{ lead: Lead; claimant?: (typeof DEMO_REPS)[number]; note: string; interactive?: boolean; match?: boolean }> = [
  {
    lead: demoLead("Northwind Analytics"),
    note: "Low uncertainty, high fit — the obvious first pick",
    interactive: true,
    match: true,
  },
  {
    lead: demoLead("Silverline Freight"),
    note: "Extreme uncertainty — the flyer",
    interactive: true,
  },
  {
    lead: demoLead("Cobalt Ledger", {
      claimed_by: jordan.id,
      claimed_at_pick: 1,
    }),
    claimant: jordan,
    note: "Claimed, round 1",
  },
  {
    lead: demoLead("Fernbrook Health"),
    note: "Strong, one gap in the file",
    interactive: true,
    match: true,
  },
  {
    lead: demoLead("Kestrel Insurance"),
    note: "Wide band, 900 seats behind it",
    interactive: true,
  },
  {
    lead: demoLead("Maple & Stone Legal", {
      claimed_by: priya.id,
      claimed_at_pick: 4,
    }),
    claimant: priya,
    note: "Claimed by another rep",
  },
  {
    lead: demoLead("Verdant Agritech"),
    note: "Narrow band, middle of the rail",
    interactive: true,
  },
  {
    lead: demoLead("Onyx Payments"),
    note: "Two unknowns, band widens accordingly",
    interactive: true,
  },
  {
    lead: demoLead("Astra Biotech", {
      claimed_by: elena.id,
      claimed_at_pick: 7,
    }),
    claimant: elena,
    note: "A gamble somebody took",
  },
  {
    lead: demoLead("Copperfield Hotels"),
    note: "Mid fit, mid uncertainty",
    interactive: true,
  },
  {
    lead: demoLead("Tinbox Novelty Co"),
    note: "Confidently bad — narrow band, hard left",
    interactive: true,
  },
  {
    lead: demoLead("Pellham Consulting", {
      claimed_by: marcus.id,
      claimed_at_pick: 12,
    }),
    claimant: marcus,
    note: "Late round, somebody had to take something",
  },
];

const RANGE_DEMO = [
  { low: 88, high: 94, label: "6 wide" },
  { low: 70, high: 84, label: "14 wide" },
  { low: 50, high: 74, label: "24 wide" },
  { low: 38, high: 76, label: "38 wide" },
  { low: 12, high: 88, label: "76 wide" },
];

export default function CardsPage() {
  return (
    <main className="ww-backdrop min-h-screen px-6 py-10">
      <div className="mx-auto max-w-[1360px]">
        <header className="mb-6">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.22em]"
            style={{ color: "var(--live)" }}
          >
            Waiver Wire
          </p>
          <h1 className="mt-1 text-4xl font-black tracking-[-0.03em]">
            The board
          </h1>
          <p
            className="mt-2 max-w-2xl text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Static gallery, no session attached. Twelve cards covering every
            state the real board can show: unclaimed, claimed, near-certain and
            near-worthless.
          </p>
        </header>

        <div className="mb-6">
          <FitLegend />
        </div>

        {/* the band, isolated, at five widths */}
        <section
          className="mb-8 rounded-xl p-5"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <h2 className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--text-faint)" }}>
            Uncertainty, held still
          </h2>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Same midpoint region, five different amounts of knowledge. The
            edges soften and the hatch strengthens as the range widens.
          </p>
          <div className="mt-4 space-y-3">
            {RANGE_DEMO.map((r) => (
              <div key={r.label} className="flex items-center gap-4">
                <span
                  className="tnum w-16 shrink-0 text-right text-[11px] font-semibold"
                  style={{ color: "var(--text-muted)" }}
                >
                  {r.label}
                </span>
                <div className="flex-1">
                  <FitBand low={r.low} high={r.high} size="lg" />
                </div>
                <span
                  className="tnum w-20 shrink-0 text-[11px]"
                  style={{ color: "var(--text-faint)" }}
                >
                  {r.low}–{r.high}
                </span>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {CARDS.map((c, i) => (
            <div key={c.lead.id} className="flex flex-col gap-2">
              <div className="flex-1">
                <LeadCard
                  lead={c.lead}
                  claimant={c.claimant}
                  rank={i + 1}
                  interactive={c.interactive}
                  matchesProfile={c.match}
                  onClaim={() => {}}
                />
              </div>
              <p
                className="min-h-[2.1rem] px-1 text-[10.5px] leading-tight"
                style={{ color: "var(--text-faint)" }}
              >
                {c.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
