# Waiver Wire

A live, NFL-style draft for assigning unclaimed inbound sales leads. A sales
team joins a room, takes turns claiming leads off a shared board while a clock
runs, and everyone watches it happen in real time.

Proof of concept for a demo video. No auth, no CRM, desktop only.

## Status

All eight build steps are in. Everything runs against the schema in
[`supabase/schema.sql`](supabase/schema.sql); drop in Supabase credentials and
the app is live.

| Step | | |
|---|---|---|
| 1 | Scaffold, Supabase schema, seed script | done |
| 2 | Lead card and the fit range band | done |
| 3 | Lobby: create, join, roster, bots, start | done |
| 4 | Draft room: board, clock, order rail | done |
| 5 | Pick transaction, broadcast, auto-pick, pass | done |
| 6 | Bot pick behaviour | done |
| 7 | Commentary via the Anthropic API | done |
| 8 | Results, undrafted list, CSV export | done |

## Setup

```bash
npm install
cp .env.local.example .env.local
```

Fill in `.env.local`, then run [`supabase/schema.sql`](supabase/schema.sql) in
the Supabase SQL editor. It drops and recreates everything, so it is safe to
re-run while iterating.

```bash
npm run dev
```

| Route | |
|---|---|
| `/` | Host a draft, or join with a code |
| `/room/[code]` | Lobby, draft room and results — whichever the session is in |
| `/demo` | The whole draft against a local engine. No database, no keys |
| `/cards` | Static card gallery |

`ANTHROPIC_API_KEY` is optional. Without it the analyst still talks — the
commentary route falls back to a written line so a demo never stalls on a
missing key.

Everything in the database is prefixed `ww_`, so this can share a Supabase
project with other small projects. The schema drops and recreates only its own
tables and can never touch anything else.

## Running it with nothing configured

**`/demo`** is the full app — lobby, clock, board, bots, auto-pick, commentary,
results, CSV — driven by an in-memory engine in
[`src/lib/localDraft.ts`](src/lib/localDraft.ts) that mirrors `ww_make_pick()`
clause for clause. You are position 1; five bots take the other seats.

The one thing it deliberately cannot show you is two people racing for the same
card. There is one browser, so there is no concurrency to arbitrate — that is
the job Postgres is there to do.

Two more things run with no database and no API key:

```bash
npm run seed -- --dry   # print the board as ASCII fit bands, audit the demo moments
npm run simulate        # run a full six-rep, three-round draft in memory
```

`simulate` exercises the snake order, the personalised sort, bot decisions,
auto-pick on a blown clock, passes, the undrafted list and the CSV, and asserts
the demo moments actually land. It also reimplements the `make_pick` guard
rails in TypeScript so a double-click can be checked before a browser is open:

```
  Two clients, one card:
    first click   → claimed
    same rep, 2nd → rejected (not_your_turn)
    other rep     → rejected (already_claimed)
```

## Seed data

The board lives in [`src/lib/leadCatalog.ts`](src/lib/leadCatalog.ts) so the app
and the seed script can never drift. Three moments are engineered into it:

1. **First-round locks.** Northwind Analytics and Cobalt Ledger — narrow band,
   far right, everything known.
2. **The flyer.** Silverline Freight — a band from 12 to 88 with 4,200 seats
   behind it and nothing verified. Its midpoint sits mid-board on purpose so it
   survives round one and somebody has to decide whether to gamble on it. The
   gambler bot is deliberately tuned to play it straight in round one for the
   same reason.
3. **A "nobody wanted these" list.** Five leads that are confidently bad.

`npm run seed` (no `--dry`) creates a real session and prints its room code.

## Why the fit band

Every lead shows a horizontal band on a 0–100 rail:

- **where the band sits** is how good we think the lead is
- **how wide the band is** is how little we actually know

Two extra cues make risk legible at a glance: wide bands fade at both edges
instead of ending cleanly and carry a diagonal hatch, while narrow bands are
solid with a crisp edge. Everything above the band on a card is fixed height,
so the bands line up across a row and can be compared by eye. Under the band,
the card lists what is known and what is not — budget, title, company size.

## Server-authoritative picks

The client never decides whether a pick is valid. `ww_make_pick()` takes a
`FOR UPDATE` lock on the session row and, in one transaction, checks the session
is live, checks it is genuinely this rep's turn under snake order, checks the
lead is still unclaimed, records the claim, and advances the pick pointer. Two
people clicking the same card produce exactly one claim and one clean rejection.

Verified against the real database — two browser windows signed in as the same
rep on the clock, both clicking the same card in the same tick, produced
exactly one pick row and one claimed lead. Calling the function directly gives
the rejection reasons the UI surfaces:

```
first click   → {"ok": true,  "pick_number": 2, "next_pick": 3}
same rep, 2nd → {"ok": false, "reason": "already_claimed"}
other rep     → {"ok": false, "reason": "not_your_turn"}
```

`ww_expire_pick()` handles a blown clock. It is idempotent and guarded by both the
pick number and the server-side deadline, so any connected client can call it —
the host fires first and everyone else backs off — which means a rep who closes
their browser mid-turn cannot stall the draft.

Clients only ever react to what comes back. Broadcast is a nudge that says
"something happened, look again"; the state itself is always re-read from
Postgres, which is what makes a duplicate click safe.

## Bots

The host can fill empty seats from the lobby. Three personalities:

| | |
|---|---|
| **Safe hands** | Takes the best-understood lead on the board. Never gambles. |
| **Swings big** | Plays it straight in round one, then hunts wide bands and big seat counts. |
| **Waits it out** | Fussy. Passes unless something genuinely good is there, and gets less fussy as the rounds run out. |

Bots are driven by the host client only, on a randomised think time, so they
never fire six times over and never feel instant.

## Sound

Synthesised with the Web Audio API — no files to ship or fail to load. A soft
thunk when a pick lands, a dry tick under the final ten seconds, a rising tone
when the board reveals, and a buzzer when the clock beats you. Mute toggle in
the header, remembered across sessions.

## The announcer

With `ELEVENLABS_API_KEY` set, every analyst line is also read aloud. The key
stays server side; the client posts the line to `/api/speak` and plays what
comes back.

- **Silent by default.** No key means a 204 and the client stops asking. Voice
  is an enhancement, never a dependency.
- **One line at a time.** A pick landing mid-sentence queues behind the current
  line rather than talking over it.
- **One synthesis per line, not per viewer.** The route caches by text, so six
  people watching a draft cost one call per pick.
- **Written for the ear.** The model is told its line will be spoken, and the
  client rewrites what is left — `82–90` becomes "82 to 90", em dashes become
  beats — before sending it.
- Muting stops the announcer mid-sentence, not just the effects.

Picking a voice:

```bash
npm run voices              # your voices, ranked for announcing
npm run voices -- --sample  # synthesise the same line in the top six
```

Samples land in `.samples/`. Listen, then set `ELEVENLABS_VOICE_ID` to the one
you want. `ELEVENLABS_MODEL_ID` defaults to `eleven_turbo_v2_5` for low latency
between picks.

> The ElevenLabs dashboard lists **key IDs**, which are not keys. The key itself
> starts with `sk_` and is only shown when you create or rotate it.

## Checking your keys

```bash
npm run doctor
```

Tests each credential and says exactly what is wrong with any that fail. Never
prints a key.

> **`.env.local` does not override a variable already in the environment.** If
> your shell exports `ANTHROPIC_API_KEY`, the dev server uses that one and the
> file is ignored — which looks exactly like a broken key, since the commentary
> route just falls back to the written lines. `npm run doctor` reads the file,
> so the two can disagree. If the analyst sounds templated, check the server log
> for `commentary: falling back to the local line` and the error underneath it.

```
  ✓ Supabase — public read     anon key can read ww_ tables
  ✓ Supabase — service role    can write and clean up
  ✓ Anthropic                  claude-haiku-4-5 replied "ready" · 14 in / 4 out
  · ElevenLabs                 not set — the draft runs without a voice
```

## What the commentary costs

`claude-haiku-4-5` is the default. It is a thirty-word line from a tightly
specified prompt, fired eighteen times a draft — the cheapest capable model is
the right one here, and Haiku needs no thinking budget for it.

Override with `ANTHROPIC_MODEL` to compare. The route drops `effort` and the
larger token budget automatically for models that do not take them, so
switching to `claude-opus-5` or back is a one-line change.

## Dev helpers

```bash
npm run typecheck
npx tsx scripts/shot.ts /cards cards            # full-page screenshot, light and dark
npx tsx scripts/clip.ts /cards ".grid" grid     # screenshot one element
npx tsx scripts/region.ts /cards 800 600 region # screenshot a scrolled region
npx tsx scripts/playDemo.ts                     # play /demo end to end and check the CSV
npx tsx scripts/raceTest.ts CODE repId          # two windows, one card, against Supabase
```

## License

MIT. See [LICENSE](LICENSE).

Take it, fork it, strip the sales framing out and draft something else with it.
No attribution required, though it is always welcome.
