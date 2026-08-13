import { fitMid, fitWidth } from "./fit";
import type { Lead, Rep } from "./types";

/**
 * The written analyst line.
 *
 * Used when there is no Anthropic key, when the API call fails, and — always —
 * in demo mode, which runs entirely in the browser with no key at all. The desk
 * never goes quiet just because a key is missing.
 *
 * Every situation carries a bank of phrasings, and the pick number rotates
 * through it. Two properties fall out of that, both of which matter for a demo
 * somebody is going to record:
 *
 *   - It is deterministic. The same draft says the same things on every run.
 *   - The banks a draft leans on are longer than the draft is picks, so two
 *     picks can never land on the same phrasing: any two pick numbers in a
 *     three-round, six-rep demo differ by less than nineteen, and nineteen is
 *     the shortest of those banks. Rare situations — the opening pick, the
 *     closing pick, an almost-empty board — fire once or twice and do not need
 *     the length.
 */

/** Rotate through a bank by pick number. Deterministic, never out of range. */
function rotate<T>(bank: T[], n: number): T {
  return bank[((n % bank.length) + bank.length) % bank.length];
}

export function analystLine({
  rep,
  lead,
  wasAuto,
  remaining,
  round,
  pickNumber = 0,
  totalPicks = 0,
}: {
  rep: Rep;
  lead: Lead | null;
  wasAuto: boolean;
  remaining: Lead[];
  round: number;
  /** Rotates the phrasing so the desk does not repeat itself. */
  pickNumber?: number;
  /** Lets the desk know when it is calling the last pick of the draft. */
  totalPicks?: number;
}): string {
  const first = rep.name.split(" ")[0];
  const best = [...remaining].sort((a, b) => fitMid(b) - fitMid(a))[0];
  const widest = [...remaining].sort((a, b) => fitWidth(b) - fitWidth(a))[0];
  const left = remaining.length;
  const n = pickNumber;

  // ---- passes ------------------------------------------------------------
  if (!lead) {
    if (!best) {
      return rotate(
        [
          `${first} passes, and the board keeps thinning.`,
          `Nothing left worth having, so ${first} takes nothing.`,
          `${first} passes on an empty board. Hard to argue with that one.`,
        ],
        n
      );
    }

    return rotate(
      [
        `${first} passes in round ${round} — ${best.company} is still sitting there, and somebody is going to be glad about that.`,
        `Nothing tempts ${first}. They pass, and ${best.company} stays right where it is.`,
        `${first} passes. Call it discipline, call it nerves — by round ${round} the difference stops mattering.`,
        `No pick from ${first}. There are ${left} leads on that board and not one of them moved them.`,
        `${first} waves it off. ${best.company} is sitting at ${best.fit_low}–${best.fit_high} and they still said no.`,
        `Another pass from ${first}, and the desk is running out of ways to defend it.`,
        `${first} holds. Round ${round}, ${left} leads left, and they would rather have the space than the wrong logo.`,
        `${first} sits this one out. ${best.company} is the best thing up there and they let it be.`,
        `Nothing doing from ${first}. Round ${round}, and they would rather keep the slot clean than fill it badly.`,
        `${first} passes again. At some point that becomes a strategy or it becomes a problem.`,
        `No thanks from ${first}. ${left} leads on that board and not one of them worth a roster spot.`,
      ],
      n
    );
  }

  const width = fitWidth(lead);
  const seats = lead.seats.toLocaleString();

  // ---- the clock made the pick -------------------------------------------
  // Its own bank rather than a prefix on the ordinary lines: bolting "out of
  // time" onto "they do not overthink it" gives you a desk that contradicts
  // itself inside one sentence. A rep who let the clock run out did not decide
  // anything, so the line should not credit them with a decision.
  if (wasAuto) {
    return rotate(
      [
        `The clock beat ${first}. ${lead.company} lands on their roster whether they wanted it or not — ${lead.fit_low}–${lead.fit_high}, ${seats} seats.`,
        `Out of time. The board picks for ${first}, and it is ${lead.company} — the best thing still sitting there.`,
        `${first} ran it all the way down and the buzzer chose. ${lead.company}, ${lead.fit_low} to ${lead.fit_high}.`,
        `No decision from ${first}, so the system made one. ${lead.company} is theirs — ${lead.industry}, ${seats} seats.`,
        `That is an auto-pick. ${first} gets ${lead.company} by default, and it is a better lead than they deserved.`,
        `${first} let the clock expire. ${lead.company} at ${lead.fit_low}–${lead.fit_high}, and they will be asked about that one.`,
        `The clock wins again. ${lead.company} to ${first}, chosen by nobody in this room.`,
        `Nothing from ${first} in time, so ${lead.company} goes to them automatically — ${seats} seats they never asked for.`,
        `${first} froze. The board hands them ${lead.company} and moves the draft along.`,
        `Zero on the clock and no card in. ${lead.company} to ${first} by default.`,
        `That is not a pick, that is a timeout. ${first} inherits ${lead.company} at ${lead.fit_low}–${lead.fit_high}.`,
        `${first} was still thinking when the buzzer went. ${lead.company}, ${seats} seats, done.`,
        `The system steps in for ${first}. ${lead.company} — ${lead.industry}, and about as safe as this board had left.`,
        `No card from ${first}. ${lead.company} goes on the roster anyway.`,
        `${first} burned the whole clock and got ${lead.company} for it. Could have gone worse.`,
        `Another auto-pick. ${first} takes ${lead.company} without saying a word.`,
        `Silence from ${first}, so the board decided. ${lead.company} at ${lead.fit_low} to ${lead.fit_high}.`,
        `${first} let it run out. ${lead.company} is the consolation — ${seats} seats of it.`,
        `Clock hits zero. ${lead.company} to ${first}, and nobody at that desk takes the credit.`,
      ],
      n
    );
  }

  // ---- the first pick of the draft ---------------------------------------
  if (pickNumber === 1) {
    return rotate(
      [
        `We are under way. ${first} is first on the clock and takes ${lead.company} at ${lead.fit_low}–${lead.fit_high}.`,
        `First off the board: ${lead.company}, to ${first}. ${seats} seats to open the draft.`,
        `And there it goes. ${first} opens with ${lead.company} — ${lead.industry}, ${seats} seats, ${lead.fit_low} to ${lead.fit_high}.`,
        `${first} sets the tone. ${lead.company} is the first name off this board.`,
      ],
      n
    );
  }

  // ---- the pick that ends it ---------------------------------------------
  if (totalPicks > 0 && pickNumber === totalPicks) {
    return rotate(
      [
        `That is the draft. ${first} closes it out with ${lead.company}, and the board is shut.`,
        `Last pick of the day goes to ${first}: ${lead.company} at ${lead.fit_low}–${lead.fit_high}. ${left} lead${left === 1 ? "" : "s"} go unclaimed.`,
        `${first} has the final word, and it is ${lead.company}. That is a wrap on the board.`,
        `And with ${lead.company} to ${first}, we are done. Everything still up there is somebody's problem tomorrow.`,
      ],
      n
    );
  }

  // ---- the board is nearly empty -----------------------------------------
  if (left <= 2) {
    return rotate(
      [
        `${first} takes ${lead.company}, and there ${left === 1 ? "is one lead" : `are ${left} leads`} left on the board.`,
        `Slim pickings now. ${lead.company} to ${first}, and the board is down to ${left}.`,
        `${first} grabs ${lead.company} before it disappears. Almost nothing left up there.`,
      ],
      n
    );
  }

  // ---- a clean, well-qualified lead --------------------------------------
  if (width <= 12) {
    return rotate(
      [
        `${first} takes ${lead.company} at ${lead.fit_low}–${lead.fit_high}. No mystery there, just a clean, qualified lead off the board.`,
        `${lead.company} goes to ${first}. ${lead.fit_low} to ${lead.fit_high} is about as narrow as this board gets — they know exactly what they just bought.`,
        `Nothing speculative about it. ${first} takes ${lead.company}, ${seats} seats, and a file with almost nothing missing.`,
        `${first} goes with the sure thing. ${lead.company} at ${lead.fit_low}–${lead.fit_high} is a lead you can actually forecast.`,
        `${lead.company} to ${first}. That band is ${width} points wide, which on this board counts as certainty.`,
        `The safe pick, and there is nothing wrong with it. ${lead.company}, ${lead.fit_low}–${lead.fit_high}, straight onto ${first}'s roster.`,
        `${first} does not need to guess. ${lead.company} is qualified, it is ${seats} seats, and it is gone.`,
        `Tight band, ${lead.industry}, ${seats} seats. ${first} takes ${lead.company} and the room barely blinks.`,
        `${first} takes the lead nobody has to argue about. ${lead.company}, ${lead.fit_low} to ${lead.fit_high}.`,
        `That is a forecast, not a hope. ${lead.company} to ${first} at ${lead.fit_low}–${lead.fit_high}.`,
        `${first} buys certainty. ${lead.company} — ${seats} seats and almost every box on the file ticked.`,
        `No homework left on that one. ${first} takes ${lead.company} and the qualifying is already done.`,
        `${lead.company} is exactly what it says it is, and ${first} knows it. ${lead.fit_low}–${lead.fit_high}, off the board.`,
        `${first} takes the clean one. ${lead.company}, ${lead.industry}, ${seats} seats, no surprises in it.`,
        `Boring in the best possible way. ${lead.company} to ${first} at ${lead.fit_low}–${lead.fit_high}.`,
        `${first} is not here to gamble. ${lead.company} comes off the board with a ${width}-point band.`,
        `That pick will not keep anybody up at night. ${lead.company} to ${first}.`,
        `${first} takes ${lead.company} and the first call writes itself. ${seats} seats, all of it known.`,
        `Straightforward from ${first}. ${lead.company}, ${lead.fit_low} to ${lead.fit_high}, and on to the next.`,
      ],
      n
    );
  }

  // ---- a genuine gamble --------------------------------------------------
  if (width >= 40) {
    return rotate(
      [
        `${first} swings at ${lead.company} — a band from ${lead.fit_low} to ${lead.fit_high} and ${seats} seats behind it. Nobody knows what that is yet.`,
        `${first} is gambling. ${lead.company} could be anything between ${lead.fit_low} and ${lead.fit_high}, and nobody at this desk would call it.`,
        `That is a swing. ${lead.company} to ${first} — ${width} points of daylight in that band.`,
        `Bold. ${first} takes ${lead.company} on a file that is mostly blank. If it lands, it is the pick of the draft.`,
        `${lead.company} off the board to ${first}, and honestly nobody knows what they just got. ${lead.fit_low} to ${lead.fit_high} is not an estimate, it is a shrug.`,
        `${first} likes the upside. ${lead.company} tops out at ${lead.fit_high} and bottoms out at ${lead.fit_low}, and the truth is somewhere nobody has looked.`,
        `Here comes the flyer. ${first} takes ${lead.company} — ${seats} seats, ${lead.industry}, and a range you could drive a truck through.`,
        `That pick will look brilliant or it will look reckless, and nobody finds out for a quarter. ${lead.company} to ${first}.`,
        `${first} is buying a lottery ticket with ${seats} seats printed on it. ${lead.company} is theirs.`,
        `Nobody has qualified ${lead.company} and ${first} took it anyway. ${lead.fit_low} to ${lead.fit_high}.`,
        `${first} goes hunting. ${lead.company} — ${width} points wide, and most of them unknown.`,
        `That is the boldest pick of the round. ${lead.company} to ${first} on almost no information.`,
        `${first} backs a hunch. ${lead.company}, ${lead.industry}, ${seats} seats, and a band that admits it knows nothing.`,
        `Risk taken. ${lead.company} to ${first} at ${lead.fit_low}–${lead.fit_high}, and the desk will not pretend to have an opinion.`,
        `${first} takes the mystery. ${lead.company} could be the best lead in this room or it could be nothing at all.`,
        `There is a case for ${lead.company} and a case against it, and ${first} has just picked a side.`,
        `${first} swings for the fence. ${lead.company}, ${seats} seats, ${lead.fit_low} to ${lead.fit_high}.`,
        `That is either courage or a shrug, and ${first} is not telling. ${lead.company} off the board.`,
        `${lead.company} to ${first}. Somebody had to find out what that is, and it may as well be them.`,
      ],
      n
    );
  }

  // ---- everything else, with a nod to what got left behind ---------------
  const braver = widest && fitWidth(widest) >= 40 ? widest : null;

  return rotate(
    [
      `${first} adds ${lead.company} at ${lead.fit_low}–${lead.fit_high}, a sensible piece of business.`,
      `${lead.company} to ${first}. ${seats} seats, ${lead.industry}, and enough in the file to work with.`,
      `Solid rather than spectacular. ${first} takes ${lead.company} and moves on.`,
      braver
        ? `${first} takes ${lead.company} and leaves ${braver.company} sitting there for somebody braver.`
        : `${first} takes ${lead.company} at ${lead.fit_low}–${lead.fit_high} — not the best lead on the board, but a long way from the worst.`,
      `${lead.company} is off the board. ${first} gets ${seats} seats and a couple of questions to answer on the first call.`,
      `No drama from ${first}. ${lead.company}, ${lead.fit_low} to ${lead.fit_high}, and there was still time on the clock.`,
      `${first} fills a hole with ${lead.company}. ${lead.industry}, ${seats} seats, and a band that leaves room for hope and for disappointment.`,
      braver
        ? `A tidy pick from ${first} in round ${round}. ${lead.company} is theirs, and ${braver.company} is still up there daring somebody.`
        : `That is a professional pick. ${lead.company} to ${first} at ${lead.fit_low}–${lead.fit_high}, nothing to argue with.`,
      `${first} does not overthink it. ${lead.company}, ${seats} seats, next.`,
      `Reasonable. ${lead.company} to ${first} at ${lead.fit_low}–${lead.fit_high} — some of it known, some of it guesswork.`,
      `${first} takes ${lead.company}. Not the best lead on this board and nowhere near the worst.`,
      `${lead.company} comes off at ${lead.fit_low} to ${lead.fit_high}. ${first} will find out the rest on the call.`,
      `A working pick from ${first}. ${lead.company}, ${lead.industry}, ${seats} seats.`,
      `${first} takes what the board gave them. ${lead.company} at ${lead.fit_low}–${lead.fit_high}.`,
      `Middle of the road, and in round ${round} that is fine. ${lead.company} to ${first}.`,
      `${first} adds ${lead.company} — ${seats} seats, half a file, and a fair chance.`,
      `Nothing flashy about it. ${lead.company} belongs to ${first} at ${lead.fit_low} to ${lead.fit_high}.`,
      `${first} banks ${lead.company}. ${lead.industry}, ${seats} seats, and enough upside to justify the slot.`,
      `A fine pick without being a memorable one. ${lead.company} to ${first}.`,
    ],
    n
  );
}
