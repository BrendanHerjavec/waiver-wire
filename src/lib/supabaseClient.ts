"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Browser client. Anon key only — it can read the board and call the
 * make_pick / expire_pick functions, and nothing else. Every mutation of
 * consequence is decided by Postgres, never here.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. See .env.local.example."
    );
  }

  client = createClient(url, key, {
    realtime: { params: { eventsPerSecond: 20 } },
  });
  return client;
}
