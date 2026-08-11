import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { normalizeRoomCode } from "@/lib/roomCode";
import { colorForPosition } from "@/lib/repColors";
import { profileToColumns } from "@/lib/profiles";
import type { SeatBand } from "@/lib/fit";

export const dynamic = "force-dynamic";

interface Body {
  code: string;
  name: string;
  industries?: string[];
  seatBand?: SeatBand;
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
  const name = (body.name ?? "").trim();
  if (!code) return NextResponse.json({ error: "Enter a room code." }, { status: 400 });
  if (!name) return NextResponse.json({ error: "Enter your name." }, { status: 400 });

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

  if (!session) {
    return NextResponse.json({ error: `No room called ${code}.` }, { status: 404 });
  }
  if (session.status !== "lobby") {
    return NextResponse.json(
      { error: "That draft has already started." },
      { status: 409 }
    );
  }

  const { data: existing } = await supabase
    .from("ww_reps")
    .select("id, draft_position")
    .eq("session_id", session.id)
    .order("draft_position");

  const taken = new Set((existing ?? []).map((r) => r.draft_position));
  if (taken.size >= MAX_REPS) {
    return NextResponse.json({ error: "That room is full." }, { status: 409 });
  }

  let position = 1;
  while (taken.has(position)) position++;

  const { data: rep, error } = await supabase
    .from("ww_reps")
    .insert({
      session_id: session.id,
      name,
      color: colorForPosition(position),
      draft_position: position,
      is_bot: false,
      ...profileToColumns({
        industries: body.industries ?? [],
        seatBand: body.seatBand ?? "mid",
      }),
    })
    .select()
    .single();

  if (error || !rep) {
    // Almost certainly the unique (session_id, draft_position) constraint:
    // two people took the same seat in the same instant. Ask them to retry.
    return NextResponse.json(
      { error: "Somebody just took that seat. Try again." },
      { status: 409 }
    );
  }

  return NextResponse.json({ code, repId: rep.id, isHost: false });
}
