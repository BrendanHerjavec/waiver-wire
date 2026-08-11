import { LEAD_CATALOG } from "./leadCatalog";
import { REP_COLORS } from "./repColors";
import type { Lead, Rep } from "./types";

/**
 * Static fixtures for the card gallery at /cards. No Supabase involved —
 * this page exists so the board can be designed and reviewed on its own.
 */

const SESSION = "00000000-0000-0000-0000-000000000000";

export const DEMO_REPS: Rep[] = [
  { name: "Jordan Reese", position: 1 },
  { name: "Priya Nair", position: 2 },
  { name: "Marcus Webb", position: 3 },
  { name: "Elena Fischer", position: 4 },
].map(({ name, position }) => ({
  id: `rep-${position}`,
  session_id: SESSION,
  name,
  color: REP_COLORS[position - 1],
  draft_position: position,
  is_bot: position > 2,
  bot_personality: position === 3 ? "safe" : position === 4 ? "gambler" : null,
  connected: true,
  pref_industries: [],
  pref_seats_min: 0,
  pref_seats_max: 100000,
  created_at: new Date(0).toISOString(),
})) as Rep[];

export function demoLead(
  company: string,
  overrides: Partial<Lead> = {}
): Lead {
  const seed = LEAD_CATALOG.find((l) => l.company === company);
  if (!seed) throw new Error(`No seed lead named ${company}`);
  return {
    id: `lead-${company.toLowerCase().replace(/\W+/g, "-")}`,
    session_id: SESSION,
    ...seed,
    claimed_by: null,
    claimed_at_pick: null,
    created_at: new Date(0).toISOString(),
    ...overrides,
  };
}
