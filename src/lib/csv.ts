import { roundOf } from "./draft";
import { fitMid } from "./fit";
import type { DraftState } from "./types";

function cell(value: string | number | boolean | null) {
  const s = value === null ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_HEADER = [
  "status",
  "round",
  "pick_number",
  "rep",
  "rep_is_bot",
  "was_auto_pick",
  "company",
  "industry",
  "geography",
  "seats",
  "source",
  "fit_low",
  "fit_high",
  "fit_midpoint",
  "uncertainty_width",
  "budget_known",
  "title_known",
  "size_verified",
  "signal",
] as const;

/**
 * One row per lead — drafted first in pick order, then everything nobody
 * wanted — followed by a row for each pass. The undrafted rows are the point
 * of the export as much as the drafted ones.
 */
export function buildCsv(state: DraftState) {
  const { session, reps, leads, picks } = state;
  const repById = new Map(reps.map((r) => [r.id, r]));
  const pickByLead = new Map(
    picks.filter((p) => p.lead_id).map((p) => [p.lead_id as string, p])
  );

  const leadRows = [...leads]
    .sort((a, b) => {
      const pa = a.claimed_at_pick ?? Number.MAX_SAFE_INTEGER;
      const pb = b.claimed_at_pick ?? Number.MAX_SAFE_INTEGER;
      return pa - pb || fitMid(b) - fitMid(a);
    })
    .map((l) => {
      const pick = pickByLead.get(l.id);
      const rep = l.claimed_by ? repById.get(l.claimed_by) : null;
      return [
        l.claimed_by ? "drafted" : "undrafted",
        l.claimed_at_pick ? roundOf(l.claimed_at_pick, session.roster_size) : "",
        l.claimed_at_pick ?? "",
        rep?.name ?? "",
        rep ? rep.is_bot : "",
        pick ? pick.was_auto : "",
        l.company,
        l.industry,
        l.geography,
        l.seats,
        l.source,
        l.fit_low,
        l.fit_high,
        (l.fit_low + l.fit_high) / 2,
        l.fit_high - l.fit_low,
        l.budget_known,
        l.title_known,
        l.size_verified,
        l.signal,
      ].map(cell);
    });

  const passRows = picks
    .filter((p) => !p.lead_id)
    .map((p) => {
      const rep = repById.get(p.rep_id);
      return [
        "passed",
        roundOf(p.pick_number, session.roster_size),
        p.pick_number,
        rep?.name ?? "",
        rep ? rep.is_bot : "",
        p.was_auto,
        ...Array<string>(CSV_HEADER.length - 6).fill(""),
      ].map(cell);
    });

  return [
    CSV_HEADER.join(","),
    ...leadRows.map((r) => r.join(",")),
    ...passRows.map((r) => r.join(",")),
  ].join("\r\n");
}
