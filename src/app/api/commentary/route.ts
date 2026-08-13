import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeRoomCode } from "@/lib/roomCode";
import { analystLine } from "@/lib/analystLine";
import { fitMid, fitWidth } from "@/lib/fit";
import { roundOf } from "@/lib/draft";
import type { Lead, Pick, Rep, Session } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Haiku by default. This is a thirty-word line from a tightly specified prompt
 * fired eighteen times a draft — the cheapest capable model is the right one,
 * and the quality difference on a task this constrained is not worth 5x.
 * Override with ANTHROPIC_MODEL to compare.
 */
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5";

/** `effort` is rejected by Haiku 4.5 and Sonnet 4.5, accepted by Opus 4.5+. */
const SUPPORTS_EFFORT = !/haiku|sonnet-4-5/.test(MODEL);

const SYSTEM = `You are the analyst on the desk for Waiver Wire, a live draft where
a sales team takes turns claiming unclaimed inbound leads.

Write exactly ONE line of commentary about the pick that just happened.

Your line is read aloud by a broadcast announcer, so write it for the ear.
Say ranges as "82 to 90", not "82-90". No symbols, no parentheses, no
abbreviations a reader would have to expand. It should sound natural said out
loud at speed.

Rules:

- One sentence, occasionally two. Never more than 30 words.
- Draft-analyst voice: confident, quick, a little wry. Never corporate.
- Refer to the rep by first name and the company by name.
- Naming the round is good when it matters — "with the last pick of round two"
  — but do not open every line the same way.
- The fit range is the whole point. A narrow range means the lead is well
  understood; a wide range means nobody knows what it is. React to that.
- Where it fits, mention what is still sitting on the board, or what this pick
  means for the reps coming up.
- No preamble, no quotation marks, no emoji, no hashtags. Just the line.`;

interface Body {
  code: string;
  pickNumber: number;
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Bad request body." }, { status: 400 });
  }

  const code = normalizeRoomCode(body.code ?? "");
  const pickNumber = Number(body.pickNumber);
  if (!code || !Number.isFinite(pickNumber)) {
    return NextResponse.json({ error: "Missing code or pickNumber." }, { status: 400 });
  }

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { data: session } = await supabase
    .from("ww_sessions")
    .select("*")
    .eq("code", code)
    .maybeSingle<Session>();

  if (!session) return NextResponse.json({ error: "No such room." }, { status: 404 });

  // The unique index on (session_id, pick_number) is the real guard, but this
  // saves an API call when two clients race.
  const { data: existing } = await supabase
    .from("ww_commentary")
    .select("text")
    .eq("session_id", session.id)
    .eq("pick_number", pickNumber)
    .maybeSingle();

  if (existing) return NextResponse.json({ text: existing.text, cached: true });

  const [{ data: reps }, { data: leads }, { data: picks }, { data: prior }] =
    await Promise.all([
      supabase.from("ww_reps").select("*").eq("session_id", session.id),
      supabase.from("ww_leads").select("*").eq("session_id", session.id),
      supabase.from("ww_picks").select("*").eq("session_id", session.id),
      supabase
        .from("ww_commentary")
        .select("text")
        .eq("session_id", session.id)
        .order("pick_number", { ascending: false })
        .limit(3),
    ]);

  const pick = (picks as Pick[] | null)?.find((p) => p.pick_number === pickNumber);
  if (!pick) {
    return NextResponse.json({ error: "That pick has not happened." }, { status: 404 });
  }

  const rep = (reps as Rep[] | null)?.find((r) => r.id === pick.rep_id);
  if (!rep) return NextResponse.json({ error: "No such rep." }, { status: 404 });

  const allLeads = (leads as Lead[] | null) ?? [];
  const lead = pick.lead_id ? allLeads.find((l) => l.id === pick.lead_id) ?? null : null;
  const remaining = allLeads.filter((l) => !l.claimed_by);
  const round = roundOf(pickNumber, session.roster_size);

  let text = analystLine({
    rep,
    lead,
    wasAuto: pick.was_auto,
    remaining,
    round,
    pickNumber,
    totalPicks: session.rounds * session.roster_size,
  });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    try {
      const top = [...remaining]
        .sort((a, b) => fitMid(b) - fitMid(a))
        .slice(0, 4)
        .map(
          (l) =>
            `${l.company} (fit ${l.fit_low}-${l.fit_high}, ${l.seats} seats, ${l.industry})`
        );

      const widest = [...remaining].sort((a, b) => fitWidth(b) - fitWidth(a))[0];

      const upcoming = (reps as Rep[])
        .slice()
        .sort((a, b) => a.draft_position - b.draft_position)
        .map((r) => r.name)
        .join(", ");

      const situation = [
        `Pick ${pickNumber} of ${session.roster_size * session.rounds}, round ${round} of ${session.rounds}.`,
        lead
          ? `${rep.name} claimed ${lead.company} — fit range ${lead.fit_low} to ${lead.fit_high} out of 100, ${lead.seats} seats, ${lead.industry}, came in via ${lead.source.toLowerCase()}. Signal: ${lead.signal}`
          : `${rep.name} passed and took nothing.`,
        pick.was_auto
          ? "This was an automatic pick — the clock expired and the system chose for them."
          : "",
        rep.is_bot ? `${rep.name} is an AI rep with a "${rep.bot_personality}" style.` : "",
        `${remaining.length} leads still unclaimed.`,
        top.length ? `Best remaining: ${top.join("; ")}.` : "",
        widest && fitWidth(widest) >= 35
          ? `Still the biggest unknown on the board: ${widest.company}, fit ${widest.fit_low} to ${widest.fit_high}, ${widest.seats} seats.`
          : "",
        `Reps in draft order: ${upcoming}.`,
        prior?.length
          ? `Your last lines, do not repeat them: ${prior.map((c) => `"${c.text}"`).join(" ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const anthropic = new Anthropic({ apiKey });
      const message = await anthropic.messages.create({
        model: MODEL,
        // A thinking model spends this budget on reasoning before it writes;
        // a non-thinking one only needs room for the line itself.
        max_tokens: SUPPORTS_EFFORT ? 2048 : 300,
        system: SYSTEM,
        ...(SUPPORTS_EFFORT ? { output_config: { effort: "low" as const } } : {}),
        messages: [{ role: "user", content: situation }],
      });

      if (message.stop_reason !== "refusal") {
        const said = message.content
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join(" ")
          .trim();
        if (said) text = said;
      }
    } catch (e) {
      console.error("commentary: falling back to the local line —", e);
    }
  }

  const { error } = await supabase
    .from("ww_commentary")
    .insert({ session_id: session.id, pick_number: pickNumber, text });

  if (error) {
    // Almost certainly the unique constraint: another client won the race.
    const { data: winner } = await supabase
      .from("ww_commentary")
      .select("text")
      .eq("session_id", session.id)
      .eq("pick_number", pickNumber)
      .maybeSingle();
    return NextResponse.json({ text: winner?.text ?? text, cached: true });
  }

  return NextResponse.json({ text });
}
