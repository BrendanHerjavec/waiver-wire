import { fitMid, fitWidth } from "./fit";
import type { Lead, Rep } from "./types";

/**
 * The written analyst line.
 *
 * Used when there is no Anthropic key, when the API call fails, and in demo
 * mode. The desk never goes quiet just because a key is missing.
 */
export function analystLine({
  rep,
  lead,
  wasAuto,
  remaining,
  round,
}: {
  rep: Rep;
  lead: Lead | null;
  wasAuto: boolean;
  remaining: Lead[];
  round: number;
}): string {
  const first = rep.name.split(" ")[0];
  const best = [...remaining].sort((a, b) => fitMid(b) - fitMid(a))[0];
  const widest = [...remaining].sort((a, b) => fitWidth(b) - fitWidth(a))[0];

  if (!lead) {
    return best
      ? `${first} passes in round ${round} — ${best.company} is still sitting there, and somebody is going to be glad about that.`
      : `${first} passes, and the board keeps thinning.`;
  }

  const width = fitWidth(lead);
  const auto = wasAuto ? "The clock beat them — " : "";

  if (width <= 12) {
    return `${auto}${first} takes ${lead.company} at ${lead.fit_low}–${lead.fit_high}. No mystery there, just a clean, qualified lead off the board.`;
  }

  if (width >= 40) {
    return `${auto}${first} swings at ${lead.company} — a band from ${lead.fit_low} to ${lead.fit_high} and ${lead.seats.toLocaleString()} seats behind it. Nobody knows what that is yet.`;
  }

  return `${auto}${first} adds ${lead.company} at ${lead.fit_low}–${lead.fit_high}${
    widest && fitWidth(widest) >= 40
      ? `, leaving ${widest.company} sitting there for somebody braver.`
      : ", a sensible piece of business."
  }`;
}
