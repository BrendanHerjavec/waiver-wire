import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Lets clients measure their offset from the server clock. */
export async function GET() {
  return NextResponse.json(
    { now: Date.now() },
    { headers: { "cache-control": "no-store" } }
  );
}
