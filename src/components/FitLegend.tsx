"use client";

import { FitBand } from "./FitBand";

const EXAMPLES: Array<{ low: number; high: number; label: string }> = [
  { low: 84, high: 92, label: "Narrow and far right — qualified, take it" },
  { low: 44, high: 62, label: "Middling, some gaps in the file" },
  { low: 12, high: 88, label: "Wide — nobody knows. A gamble" },
];

/**
 * Shown once above the board. A viewer should be able to read every card on
 * screen after four seconds with this.
 */
export function FitLegend({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="rounded-lg px-3 py-2.5"
      style={{
        background: "var(--surface-2)",
        border: "1px solid var(--border)",
      }}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {!compact && (
          <span
            className="text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ color: "var(--text-faint)" }}
          >
            Reading the band
          </span>
        )}
        {EXAMPLES.map((e) => (
          <div key={e.label} className="flex items-center gap-2.5">
            <div className="w-20 shrink-0">
              <FitBand low={e.low} high={e.high} size="sm" ticks={false} />
            </div>
            <span
              className="text-[10.5px] leading-tight"
              style={{ color: "var(--text-muted)" }}
            >
              {e.label}
            </span>
          </div>
        ))}
      </div>
      {!compact && (
        <p
          className="mt-2 border-t pt-2 text-[10.5px]"
          style={{ color: "var(--text-faint)", borderColor: "var(--border)" }}
        >
          Position on the rail is how good we think the lead is. Width is how
          little we know about it.
        </p>
      )}
    </div>
  );
}
