"use client";

import { fitMid, fitWidth, riskBand, RISK_LABEL } from "@/lib/fit";

/**
 * THE fit range band.
 *
 * One rail, 0 on the left, 100 on the right. A lead is drawn as a band, not
 * a number:
 *
 *   • where the band sits   = how good we think the lead is
 *   • how wide the band is  = how little we actually know
 *
 * So a narrow band hard right is a qualified, ready-to-work lead, and a band
 * smeared across half the rail is a gamble. Two extra cues make the gamble
 * legible in about a second: wide bands fade out at both edges instead of
 * ending cleanly, and they carry a diagonal hatch. Narrow bands are solid
 * with a crisp edge.
 */

// Colour ramp along the rail: unremarkable → interesting → excellent.
const RAMP: Array<[number, [number, number, number]]> = [
  [0, [139, 144, 163]],
  [50, [59, 111, 224]],
  [100, [10, 169, 102]],
];

function rampAt(v: number) {
  const x = Math.max(0, Math.min(100, v));
  for (let i = 0; i < RAMP.length - 1; i++) {
    const [p0, c0] = RAMP[i];
    const [p1, c1] = RAMP[i + 1];
    if (x >= p0 && x <= p1) {
      const t = p1 === p0 ? 0 : (x - p0) / (p1 - p0);
      const c = c0.map((n, k) => Math.round(n + (c1[k] - n) * t));
      return `rgb(${c[0]} ${c[1]} ${c[2]})`;
    }
  }
  const last = RAMP[RAMP.length - 1][1];
  return `rgb(${last[0]} ${last[1]} ${last[2]})`;
}

export interface FitBandProps {
  low: number;
  high: number;
  /** Rail height. */
  size?: "sm" | "md" | "lg";
  /** Draw the 25 / 50 / 75 tick marks. */
  ticks?: boolean;
  /** Claimed leads keep the shape but lose the colour. */
  dimmed?: boolean;
}

const HEIGHTS = { sm: 10, md: 14, lg: 20 } as const;

export function FitBand({
  low,
  high,
  size = "md",
  ticks = true,
  dimmed = false,
}: FitBandProps) {
  const lo = Math.max(0, Math.min(100, low));
  const hi = Math.max(lo, Math.min(100, high));
  const width = hi - lo;
  const mid = (lo + hi) / 2;
  const band = riskBand({ fit_low: lo, fit_high: hi });

  const h = HEIGHTS[size];

  // Edge softness and hatch strength both scale with ignorance.
  const uncertainty = Math.min(1, width / 60);
  const fade = Math.min(26, 4 + uncertainty * 26); // % of the band that fades
  const hatch = 0.1 + uncertainty * 0.34;

  const cLow = rampAt(lo);
  const cHigh = rampAt(hi);

  const maskEdge =
    width < 6
      ? "none"
      : `linear-gradient(90deg, transparent 0%, #000 ${fade}%, #000 ${
          100 - fade
        }%, transparent 100%)`;

  return (
    <div
      className="relative w-full select-none"
      role="img"
      aria-label={`Fit estimate ${Math.round(lo)} to ${Math.round(
        hi
      )} out of 100. ${RISK_LABEL[band]}.`}
    >
      {/* rail */}
      <div
        className="relative w-full overflow-hidden rounded-full"
        style={{ height: h, background: "var(--fit-rail)" }}
      >
        {ticks &&
          [25, 50, 75].map((t) => (
            <span
              key={t}
              className="absolute top-0 bottom-0"
              style={{
                left: `${t}%`,
                width: 1,
                background: "var(--fit-tick)",
              }}
            />
          ))}

        {/* the band */}
        <div
          className="absolute top-0 bottom-0 ww-fit-band"
          style={{
            left: `${lo}%`,
            width: `${Math.max(width, 1.6)}%`,
            borderRadius: h,
            backgroundImage: dimmed
              ? "linear-gradient(90deg, var(--border-strong), var(--border-strong))"
              : `linear-gradient(90deg, ${cLow}, ${cHigh})`,
            WebkitMaskImage: maskEdge === "none" ? undefined : maskEdge,
            maskImage: maskEdge === "none" ? undefined : maskEdge,
            opacity: dimmed ? 0.8 : 1,
          }}
        >
          {width >= 18 && !dimmed && (
            <span
              className="absolute inset-0"
              style={{
                borderRadius: h,
                backgroundImage: `repeating-linear-gradient(112deg, rgb(255 255 255 / ${hatch}) 0 2px, transparent 2px 7px)`,
              }}
            />
          )}
        </div>

        {/* Midpoint notch — the single number a viewer would have quoted.
            Skipped on narrow bands, where it would just bisect the pill. */}
        {!dimmed && width >= 22 && (
          <span
            className="absolute top-0 bottom-0"
            style={{
              left: `${mid}%`,
              width: 2,
              marginLeft: -1,
              borderRadius: 2,
              background: "var(--surface)",
              opacity: 0.7,
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Rail + numbers + risk word. Used on the card. */
export function FitBandRow({
  low,
  high,
  dimmed = false,
}: {
  low: number;
  high: number;
  dimmed?: boolean;
}) {
  const band = riskBand({ fit_low: low, fit_high: high });
  const w = fitWidth({ fit_low: low, fit_high: high });

  const riskColor =
    band === "known"
      ? "var(--good)"
      : band === "hazy"
      ? "var(--warn)"
      : "var(--live)";

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span
          className="text-[10px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--text-faint)" }}
        >
          Fit range
        </span>
        <span className="flex items-baseline gap-2">
          <span
            className="tnum text-[13px] font-bold"
            style={{ color: dimmed ? "var(--text-faint)" : "var(--text)" }}
          >
            {low}–{high}
          </span>
          <span
            className="text-[10px] font-semibold uppercase tracking-[0.1em]"
            style={{ color: dimmed ? "var(--text-faint)" : riskColor }}
          >
            {RISK_LABEL[band]}
          </span>
        </span>
      </div>

      <FitBand low={low} high={high} dimmed={dimmed} />

      <div
        className="flex justify-between text-[10px]"
        style={{ color: "var(--text-faint)" }}
      >
        <span>weak</span>
        <span className="tnum">
          ±{Math.round(w / 2)} uncertainty
        </span>
        <span>strong</span>
      </div>
    </div>
  );
}

export { fitMid, fitWidth };
