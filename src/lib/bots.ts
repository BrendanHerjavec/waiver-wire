import { bestByFit, fitMid, fitWidth } from "./fit";
import type { BotPersonality, Lead } from "./types";

/**
 * Bot reps. The demo gets recorded by one person, so the room has to be able
 * to fill itself — and a three-person team should be able to use this for
 * real without pretending to be six.
 *
 * Three distinct, legible personalities. A viewer should be able to guess
 * which bot took which lead.
 */

export const BOT_STYLE: Record<
  BotPersonality,
  { label: string; blurb: string }
> = {
  safe: {
    label: "Safe hands",
    blurb: "Takes the best-understood lead on the board. Never gambles.",
  },
  gambler: {
    label: "Swings big",
    blurb: "Drawn to wide bands and big seat counts. Loves a mystery.",
  },
  passer: {
    label: "Waits it out",
    blurb: "Fussy. Passes unless something genuinely good is there.",
  },
};

export const BOT_NAMES: Record<BotPersonality, string[]> = {
  safe: ["Kim Alvarez", "Dale Whitmore", "Sunni Park"],
  gambler: ["Theo Marsh", "Val Okafor", "Rico Benn"],
  passer: ["Rae Lindqvist", "Noor Haddad", "Gus Pryor"],
};

/** Bots are added in this order when the host fills empty seats. */
export const BOT_FILL_ORDER: BotPersonality[] = [
  "safe",
  "gambler",
  "passer",
  "safe",
  "gambler",
  "passer",
  "gambler",
];

/** Randomised think time so a bot pick does not land the instant it is on. */
export function botThinkTimeMs(personality: BotPersonality) {
  const [lo, hi] =
    personality === "gambler"
      ? [1800, 5200] // decisive, a little reckless
      : personality === "passer"
      ? [4200, 9500] // dithers
      : [2600, 6800];
  return Math.round(lo + Math.random() * (hi - lo));
}

export interface BotDecision {
  leadId: string | null;
  /** For the commentary prompt and the transcript. */
  rationale: string;
}

/**
 * What does this bot do with the board in front of it?
 * `null` leadId means pass.
 */
export function botDecide(
  personality: BotPersonality,
  leads: Lead[],
  round: number
): BotDecision {
  const open = leads.filter((l) => !l.claimed_by);
  if (open.length === 0) return { leadId: null, rationale: "board empty" };

  if (personality === "safe") {
    // Highest fit among the leads it actually understands. Falls back to the
    // plain best if nothing is well qualified.
    const known = open.filter((l) => fitWidth(l) <= 20);
    const pool = known.length ? known : open;
    const choice = [...pool].sort(
      (a, b) => fitMid(b) - fitMid(a) || fitWidth(a) - fitWidth(b)
    )[0];
    return { leadId: choice.id, rationale: "safest available" };
  }

  if (personality === "gambler") {
    // The gambler ramps. In round one it behaves like everyone else and takes
    // real quality — burning an early pick on a total unknown while a
    // qualified lead sits there is not bravery, it is bad drafting, and it
    // also robs the room of the later moment where somebody has to decide
    // whether the flyer is worth it. From round two it starts swinging: it
    // scores off the TOP of the band rather than the middle, and the wider
    // and bigger the lead, the more it likes it.
    const early = round <= 1;
    const ceiling = (l: Lead) => (early ? fitMid(l) : l.fit_high);
    const widthWeight = early ? 0.1 : round === 2 ? 0.6 : 0.9;
    const seatWeight = early ? 3 : 6;

    const choice = [...open].sort((a, b) => {
      const upside = (l: Lead) =>
        ceiling(l) +
        fitWidth(l) * widthWeight +
        Math.log10(Math.max(l.seats, 1)) * seatWeight;
      return upside(b) - upside(a);
    })[0];
    return {
      leadId: choice.id,
      rationale: early ? "best available" : "biggest upside",
    };
  }

  // passer: only bites on something genuinely good, and gets less fussy as
  // the rounds run out.
  const bar = round <= 1 ? 72 : round === 2 ? 60 : 48;
  const best = bestByFit(open);
  if (best && fitMid(best) >= bar) {
    return { leadId: best.id, rationale: "finally worth it" };
  }
  // Roughly one in four passes becomes a grudging pick, so it does not pass
  // every single round and end the draft with nothing.
  if (Math.random() < 0.25 && best) {
    return { leadId: best.id, rationale: "grudging pick" };
  }
  return { leadId: null, rationale: "nothing worth taking" };
}
