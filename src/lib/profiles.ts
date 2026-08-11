import { INDUSTRIES } from "./leadCatalog";
import { SEAT_BAND_RANGE, type SeatBand } from "./fit";

/**
 * The rep profile captured at join time. Two questions, ten seconds, and it
 * is enough to rank the board so a rep who prepared nothing still opens on
 * their best options.
 */

export interface RepProfileInput {
  industries: string[];
  seatBand: SeatBand;
}

/** The shortlist offered at join. Keeps the form to one screen. */
export const PROFILE_INDUSTRIES: string[] = [...INDUSTRIES];

export function profileToColumns(profile: RepProfileInput) {
  const [min, max] = SEAT_BAND_RANGE[profile.seatBand] ?? [0, 1_000_000];
  return {
    pref_industries: profile.industries.slice(0, 5),
    pref_seats_min: min,
    pref_seats_max: max,
  };
}

/** Bots get a profile too, so their boards differ from each other. */
export function randomProfile(): RepProfileInput {
  const pool = [...PROFILE_INDUSTRIES];
  const industries: string[] = [];
  for (let i = 0; i < 2 && pool.length; i++) {
    industries.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  const bands: SeatBand[] = ["small", "mid", "enterprise"];
  return {
    industries,
    seatBand: bands[Math.floor(Math.random() * bands.length)],
  };
}
