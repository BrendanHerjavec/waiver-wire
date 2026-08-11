/**
 * Finds a voice for the draft desk.
 *
 *   npm run voices            list your voices, ranked for announcing
 *   npm run voices -- --sample  also synthesise the same line in the top voices
 *
 * Samples land in .samples/ so you can listen and pick. Set the winner as
 * ELEVENLABS_VOICE_ID in .env.local.
 */

import { config } from "dotenv";
import { mkdir, writeFile } from "node:fs/promises";

config({ path: ".env.local" });

const KEY = process.env.ELEVENLABS_API_KEY;
const MODEL = process.env.ELEVENLABS_MODEL_ID ?? "eleven_turbo_v2_5";
const SAMPLE = process.argv.includes("--sample");
const TOP = 8;

/** A real line from the board, with the numbers a range read has to handle. */
const LINE =
  "Theo swings at Silverline Freight, a band from 12 to 88 with 4,200 seats behind it. Nobody knows what that is yet.";

interface Voice {
  voice_id: string;
  name: string;
  category?: string;
  labels?: Record<string, string>;
  description?: string;
}

/**
 * What a draft desk wants: a confident, middle-aged, well-projected read that
 * suits narration or news. Breathy, soft, whispering and childlike all score
 * badly — they sound wrong the moment a clock is running.
 */
function score(v: Voice) {
  const l = v.labels ?? {};
  const bag = [
    l.descriptive,
    l.description,
    l.use_case,
    l.age,
    l.accent,
    v.description,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  let s = 0;
  const good = [
    // A draft desk is broadcast, not narration. Weight the words that
    // actually describe someone calling live action.
    ["broadcast", 6],
    ["announcer", 6],
    ["news", 4],
    ["resonant", 3],
    ["authoritative", 3],
    ["confident", 3],
    ["energetic", 3],
    ["hyped", 3],
    ["deep", 3],
    ["firm", 2],
    ["dominant", 2],
    ["crisp", 2],
    ["entertainment", 2],
    ["advertisement", 2],
    ["professional", 1],
    ["mature", 1],
    ["middle_aged", 2],
  ] as const;
  const bad = [
    ["whisper", -6],
    ["asmr", -6],
    ["child", -5],
    ["meditat", -5],
    ["characters_animation", -4],
    ["breathy", -3],
    ["cute", -3],
    ["sassy", -3],
    ["quirky", -3],
    ["soft", -3],
    ["chill", -2],
    ["gentle", -2],
    ["calm", -2],
    ["casual", -2],
    ["conversational", -1],
  ] as const;

  for (const [word, n] of good) if (bag.includes(word)) s += n;
  for (const [word, n] of bad) if (bag.includes(word)) s += n;
  return s;
}

async function main() {
  if (!KEY) {
    console.error("\n  ELEVENLABS_API_KEY is not set in .env.local\n");
    process.exit(1);
  }
  if (!KEY.startsWith("sk_")) {
    console.error(
      "\n  That is not an ElevenLabs API key — real keys start with \"sk_\".\n" +
        "  The dashboard list shows key IDs; the key itself is only revealed when\n" +
        "  you create or rotate it. Make a new key and paste that.\n"
    );
    process.exit(1);
  }

  const res = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": KEY },
  });
  if (!res.ok) {
    console.error(`\n  ElevenLabs returned ${res.status}\n${await res.text()}\n`);
    process.exit(1);
  }

  const { voices = [] } = (await res.json()) as { voices?: Voice[] };
  const ranked = [...voices].sort((a, b) => score(b) - score(a));

  console.log(`\n── ${voices.length} voices on your account ─────────────────────\n`);
  for (const [i, v] of ranked.entries()) {
    const l = v.labels ?? {};
    const traits = [l.gender, l.age, l.accent, l.descriptive, l.use_case]
      .filter(Boolean)
      .join(", ");
    console.log(
      `  ${i < TOP ? "★" : " "} ${String(score(v)).padStart(3)}  ` +
        `${v.name.padEnd(18)} ${v.voice_id}  ${traits}`
    );
  }

  if (!SAMPLE) {
    console.log("\n  Re-run with --sample to hear the top ones.\n");
    return;
  }

  await mkdir(".samples", { recursive: true });
  console.log(`\n  Synthesising the same line in the top ${TOP}…\n`);

  for (const v of ranked.slice(0, TOP)) {
    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${v.voice_id}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": KEY,
          "content-type": "application/json",
          accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: LINE,
          model_id: MODEL,
          voice_settings: {
            stability: 0.4,
            similarity_boost: 0.75,
            style: 0.45,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!r.ok) {
      console.log(`  ✗ ${v.name} — ${r.status} ${(await r.text()).slice(0, 120)}`);
      continue;
    }

    const file = `.samples/${v.name.replace(/\W+/g, "-").toLowerCase()}.mp3`;
    await writeFile(file, Buffer.from(await r.arrayBuffer()));
    console.log(`  ✓ ${file.padEnd(34)} ${v.voice_id}`);
  }

  console.log(
    "\n  Listen, then set ELEVENLABS_VOICE_ID in .env.local to the id you want.\n"
  );
}

main();
