import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { LEAD_CATALOG } from "@/lib/leadCatalog";
import { makeRoomCode } from "@/lib/roomCode";
import { colorForPosition } from "@/lib/repColors";
import { profileToColumns } from "@/lib/profiles";
import type { SeatBand } from "@/lib/fit";

export const dynamic = "force-dynamic";

interface Body {
  hostName: string;
  industries?: string[];
  seatBand?: SeatBand;
  rounds?: number;
  secondsPerPick?: number;
}

/** Host opens a room: session + the seeded board + the host as rep 1. */
export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Bad request body." }, { status: 400 });
  }

  const hostName = (body.hostName ?? "").trim();
  if (!hostName) {
    return NextResponse.json({ error: "Enter your name." }, { status: 400 });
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

  // Room codes are short enough to collide; retry a few times.
  let session = null;
  let lastError = "";
  for (let attempt = 0; attempt < 6 && !session; attempt++) {
    const code = makeRoomCode();
    const { data, error } = await supabase
      .from("ww_sessions")
      .insert({
        code,
        rounds: Math.min(Math.max(body.rounds ?? 3, 1), 6),
        seconds_per_pick: Math.min(Math.max(body.secondsPerPick ?? 30, 5), 120),
      })
      .select()
      .single();
    if (data) session = data;
    else lastError = error?.message ?? "unknown";
  }

  if (!session) {
    return NextResponse.json(
      { error: `Could not create a room: ${lastError}` },
      { status: 500 }
    );
  }

  const { error: leadErr } = await supabase
    .from("ww_leads")
    .insert(LEAD_CATALOG.map((l) => ({ ...l, session_id: session.id })));

  if (leadErr) {
    await supabase.from("ww_sessions").delete().eq("id", session.id);
    return NextResponse.json(
      { error: `Could not seed the board: ${leadErr.message}` },
      { status: 500 }
    );
  }

  const { data: rep, error: repErr } = await supabase
    .from("ww_reps")
    .insert({
      session_id: session.id,
      name: hostName,
      color: colorForPosition(1),
      draft_position: 1,
      is_bot: false,
      ...profileToColumns({
        industries: body.industries ?? [],
        seatBand: body.seatBand ?? "mid",
      }),
    })
    .select()
    .single();

  if (repErr || !rep) {
    await supabase.from("ww_sessions").delete().eq("id", session.id);
    return NextResponse.json(
      { error: `Could not add you to the room: ${repErr?.message}` },
      { status: 500 }
    );
  }

  await supabase
    .from("ww_sessions")
    .update({ host_rep_id: rep.id })
    .eq("id", session.id);

  return NextResponse.json({ code: session.code, repId: rep.id, isHost: true });
}
