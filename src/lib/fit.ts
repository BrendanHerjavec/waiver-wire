import type { Lead, Rep, SeedLead } from "./types";

type FitLike = Pick<Lead, "fit_low" | "fit_high">;

export const fitMid = (l: FitLike) => (l.fit_low + l.fit_high) / 2;
export const fitWidth = (l: FitLike) => l.fit_high - l.fit_low;

/** 0 = we know nothing, 1 = the file is airtight. */
export function confidence(l: FitLike) {
  return Math.max(0, Math.min(1, 1 - fitWidth(l) / 70));
}

export type RiskBand = "known" | "hazy" | "unknown";

export function riskBand(l: FitLike): RiskBand {
  const w = fitWidth(l);
  if (w <= 16) return "known";
  if (w <= 34) return "hazy";
  return "unknown";
}

export const RISK_LABEL: Record<RiskBand, string> = {
  known: "Well qualified",
  hazy: "Partly known",
  unknown: "Mostly unknown",
};

/** Seat-count bands used for both rep profiles and board copy. */
export type SeatBand = "small" | "mid" | "enterprise";

export function seatBand(seats: number): SeatBand {
  if (seats < 100) return "small";
  if (seats < 500) return "mid";
  return "enterprise";
}

export const SEAT_BAND_RANGE: Record<SeatBand, [number, number]> = {
  small: [0, 99],
  mid: [100, 499],
  enterprise: [500, 1_000_000],
};

export const SEAT_BAND_LABEL: Record<SeatBand, string> = {
  small: "Under 100 seats",
  mid: "100 – 500 seats",
  enterprise: "500+ seats",
};

/**
 * Personalised board sort.
 *
 * Each rep gets a profile when they join (preferred industries, preferred
 * deal size). Their board is ranked against that profile so a rep who did
 * zero preparation still finds their best options at the top left.
 *
 * Deliberately a plain weighted score — no model call.
 */
export function personalScore(lead: Lead, rep?: Rep | null): number {
  const base = fitMid(lead); // 0-100, the shared view of quality

  if (!rep) return base;

  let score = base;

  if (rep.pref_industries?.includes(lead.industry)) score += 14;

  const inBand =
    lead.seats >= rep.pref_seats_min && lead.seats <= rep.pref_seats_max;
  if (inBand) score += 10;

  // Certainty is worth a little on its own: all else equal, take the lead
  // you actually understand.
  score += confidence(lead) * 6;

  return score;
}

export function sortForRep(leads: Lead[], rep?: Rep | null): Lead[] {
  return [...leads].sort((a, b) => {
    // Claimed leads sink, but stay on the board so it visibly thins out.
    const ac = a.claimed_by ? 1 : 0;
    const bc = b.claimed_by ? 1 : 0;
    if (ac !== bc) return ac - bc;

    const d = personalScore(b, rep) - personalScore(a, rep);
    if (Math.abs(d) > 0.001) return d;
    return a.company.localeCompare(b.company);
  });
}

/** What the bots and the auto-pick reach for. */
export function bestByFit(leads: Lead[]): Lead | undefined {
  return [...leads]
    .filter((l) => !l.claimed_by)
    .sort(
      (a, b) =>
        fitMid(b) - fitMid(a) ||
        fitWidth(a) - fitWidth(b) ||
        a.company.localeCompare(b.company)
    )[0];
}

export function knownCount(l: Pick<SeedLead, "budget_known" | "title_known" | "size_verified">) {
  return [l.budget_known, l.title_known, l.size_verified].filter(Boolean).length;
}
