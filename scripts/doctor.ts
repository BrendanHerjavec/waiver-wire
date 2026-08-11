/**
 * Checks every credential in .env.local, one at a time, and says exactly what
 * is wrong with each. Never prints a key.
 *
 *   npm run doctor
 */

import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import Anthropic from "@anthropic-ai/sdk";

config({ path: ".env.local" });

type Status = "ok" | "fail" | "skip";
const results: Array<{ name: string; status: Status; detail: string }> = [];

function record(name: string, status: Status, detail = "") {
  results.push({ name, status, detail });
}

/** Shows enough of a key to identify it, never enough to use it. */
function fingerprint(key?: string) {
  if (!key) return "not set";
  if (key.length < 12) return `${key.length} chars — too short to be valid`;
  return `${key.slice(0, 7)}…${key.slice(-4)} (${key.length} chars)`;
}

async function checkSupabaseRead() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return record("Supabase — public read", "fail", "URL or anon key missing");

  const supabase = createClient(url, anon);
  const { error } = await supabase.from("ww_sessions").select("id").limit(1);
  if (error) return record("Supabase — public read", "fail", error.message);
  record("Supabase — public read", "ok", "anon key can read ww_ tables");
}

async function checkSupabaseWrite() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) return record("Supabase — service role", "fail", "URL missing");
  if (!key) {
    return record(
      "Supabase — service role",
      "skip",
      "SUPABASE_SERVICE_ROLE_KEY is empty — hosting and joining rooms will not work"
    );
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const code = `ZZ${Math.floor(Math.random() * 90 + 10)}`;
  const { data, error } = await supabase
    .from("ww_sessions")
    .insert({ code })
    .select("id")
    .single();

  if (error) {
    return record(
      "Supabase — service role",
      "fail",
      `${error.message} — key looks like ${fingerprint(key)}`
    );
  }

  await supabase.from("ww_sessions").delete().eq("id", data.id);
  record("Supabase — service role", "ok", "can write and clean up");
}

async function checkAnthropic() {
  const key = process.env.ANTHROPIC_API_KEY;
  const model = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5";
  if (!key) {
    return record(
      "Anthropic",
      "skip",
      "not set — the analyst will use the written lines"
    );
  }

  try {
    const client = new Anthropic({ apiKey: key });
    const res = await client.messages.create({
      model,
      max_tokens: 32,
      messages: [{ role: "user", content: "Reply with the single word: ready" }],
    });
    const said = res.content.find((b) => b.type === "text");
    record(
      "Anthropic",
      "ok",
      `${model} replied "${said && "text" in said ? said.text.trim() : ""}" · ` +
        `${res.usage.input_tokens} in / ${res.usage.output_tokens} out`
    );
  } catch (e) {
    record("Anthropic", "fail", e instanceof Error ? e.message : String(e));
  }
}

async function checkElevenLabs() {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    return record("ElevenLabs", "skip", "not set — the draft runs without a voice");
  }
  if (!key.startsWith("sk_")) {
    return record(
      "ElevenLabs",
      "fail",
      `key is ${fingerprint(key)} — real keys start with "sk_". ` +
        "This looks like the key ID from the dashboard list rather than the key itself."
    );
  }

  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": key },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return record("ElevenLabs", "fail", `${res.status} — ${detail.slice(0, 200)}`);
    }
    const data = (await res.json()) as { voices?: unknown[] };
    record("ElevenLabs", "ok", `${data.voices?.length ?? 0} voices available`);
  } catch (e) {
    record("ElevenLabs", "fail", e instanceof Error ? e.message : String(e));
  }
}

async function main() {
  console.log("\n── Waiver Wire credentials ───────────────────────────────\n");

  await checkSupabaseRead();
  await checkSupabaseWrite();
  await checkAnthropic();
  await checkElevenLabs();

  const mark = { ok: "✓", fail: "✗", skip: "·" };
  for (const r of results) {
    console.log(`  ${mark[r.status]} ${r.name.padEnd(26)} ${r.detail}`);
  }

  const failed = results.filter((r) => r.status === "fail");
  const skipped = results.filter((r) => r.status === "skip");
  console.log(
    `\n  ${results.length - failed.length - skipped.length} ok, ` +
      `${failed.length} failing, ${skipped.length} not configured\n`
  );
  process.exit(failed.length ? 1 : 0);
}

main();
