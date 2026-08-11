import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeRoomCode } from "@/lib/roomCode";
import { colorForPosition } from "@/lib/repColors";
import { profileToColumns, randomProfile } from "@/lib/profiles";
import { BOT_FILL_ORDER, BOT_NAMES } from "@/lib/bots";
import type { BotPersonality } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Body {
  code: string;
  /** Add one bot of this personality. */
  personality?: BotPersonality;
  /** Or top the roster up to this many reps with a mix. */
  fillTo?: number;
}

const MAX_REPS = 8;

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Bad request body." }, { status: 400 });
  }

  const code = normalizeRoomCode(body.code ?? "");
  if (!code) return NextResponse.json({ error: "Enter a room code." }, { status: 400 });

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
    .select("id, status")
    .eq("code", code)
    .maybeSingle();

  if (!session) return NextResponse.json({ error: "No such room." }, { status: 404 });
  if (session.status !== "lobby") {
    return NextResponse.json(
      { error: "The draft has already started." },
      { status: 409 }
    );
  }

  const { data: existing } = await supabase
    .from("ww_reps")
    .select("name, draft_position, is_bot, bot_personality")
    .eq("session_id", session.id);

  const reps = existing ?? [];
  const taken = new Set(reps.map((r) => r.draft_position));
  const usedNames = new Set(reps.map((r) => r.name));

  const target = body.fillTo
    ? Math.min(Math.max(body.fillTo, reps.length), MAX_REPS)
    : Math.min(reps.length + 1, MAX_REPS);

  const toAdd = target - reps.length;
  if (toAdd <= 0) {
    return NextResponse.json({ added: 0, reps: reps.length });
  }

  const botsSoFar = reps.filter((r) => r.is_bot).length;
  const rows = [];

  for (let i = 0; i < toAdd; i++) {
    let position = 1;
    while (taken.has(position)) position++;
    taken.add(position);

    const personality: BotPersonality =
      body.personality ?? BOT_FILL_ORDER[(botsSoFar + i) % BOT_FILL_ORDER.length];

    const name =
      BOT_NAMES[personality].find((n) => !usedNames.has(n)) ??
      `${BOT_NAMES[personality][0]} ${botsSoFar + i + 1}`;
    usedNames.add(name);

    rows.push({
      session_id: session.id,
      name,
      color: colorForPosition(position),
      draft_position: position,
      is_bot: true,
      bot_personality: personality,
      ...profileToColumns(randomProfile()),
    });
  }

  const { error } = await supabase.from("ww_reps").insert(rows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ added: rows.length, reps: reps.length + rows.length });
}

/** Host removes a bot from the lobby. */
export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const repId = searchParams.get("repId");
  if (!repId) return NextResponse.json({ error: "Missing repId." }, { status: 400 });

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Supabase is not configured." },
      { status: 503 }
    );
  }

  const { data: rep } = await supabase
    .from("ww_reps")
    .select("id, is_bot, session_id")
    .eq("id", repId)
    .maybeSingle();

  if (!rep) return NextResponse.json({ error: "No such rep." }, { status: 404 });
  if (!rep.is_bot) {
    return NextResponse.json({ error: "Only bots can be removed." }, { status: 403 });
  }

  const { data: session } = await supabase
    .from("ww_sessions")
    .select("status")
    .eq("id", rep.session_id)
    .maybeSingle();

  if (session?.status !== "lobby") {
    return NextResponse.json(
      { error: "The draft has already started." },
      { status: 409 }
    );
  }

  const { error } = await supabase.from("ww_reps").delete().eq("id", repId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
