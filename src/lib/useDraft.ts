"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "./supabaseClient";
import type {
  Commentary,
  DraftState,
  Lead,
  Pick,
  PickResult,
  Rep,
  Session,
} from "./types";

export interface PickEvent {
  pick_number: number;
  rep_id: string;
  lead_id: string | null;
  was_auto: boolean;
  complete: boolean;
}

export interface UseDraft {
  state: DraftState | null;
  /** Rep ids currently connected, from Realtime Presence. */
  present: Set<string>;
  error: string | null;
  loading: boolean;
  /** Server time minus local time, in ms. Keeps the clock honest across machines. */
  clockOffset: number;
  refresh: () => Promise<void>;
  /** The last pick that arrived, so screens can react (sound, animation). */
  lastEvent: PickEvent | null;
  claim: (leadId: string | null, repId: string, wasAuto?: boolean) => Promise<PickResult>;
  expire: (pickNumber: number) => Promise<PickResult>;
  start: () => Promise<{ ok: boolean; reason?: string }>;
  /** Write the analyst line for a pick. The host client is the only caller. */
  commentate: (pickNumber: number) => Promise<void>;
  broadcast: (event: string, payload: Record<string, unknown>) => void;
}

async function fetchState(code: string): Promise<DraftState> {
  const supabase = getSupabase();

  const { data: session, error: sErr } = await supabase
    .from("ww_sessions")
    .select("*")
    .eq("code", code.toUpperCase())
    .maybeSingle();

  if (sErr) throw new Error(sErr.message);
  if (!session) throw new Error(`No room with the code ${code.toUpperCase()}.`);

  const sid = (session as Session).id;

  const [reps, leads, picks, commentary] = await Promise.all([
    supabase.from("ww_reps").select("*").eq("session_id", sid).order("draft_position"),
    supabase.from("ww_leads").select("*").eq("session_id", sid).order("company"),
    supabase.from("ww_picks").select("*").eq("session_id", sid).order("pick_number"),
    supabase
      .from("ww_commentary")
      .select("*")
      .eq("session_id", sid)
      .order("pick_number"),
  ]);

  const firstError = [reps, leads, picks, commentary].find((r) => r.error);
  if (firstError?.error) throw new Error(firstError.error.message);

  return {
    session: session as Session,
    reps: (reps.data ?? []) as Rep[],
    leads: (leads.data ?? []) as Lead[],
    picks: (picks.data ?? []) as Pick[],
    commentary: (commentary.data ?? []) as Commentary[],
  };
}

/**
 * One hook, one channel, one source of truth.
 *
 * Everything the client shows comes from the database. Broadcast is only ever
 * a nudge saying "something happened, look again" — no client ever mutates
 * its own view of who owns what. That is what makes a duplicate click safe.
 */
export function useDraft(code: string, repId: string | null): UseDraft {
  const [state, setState] = useState<DraftState | null>(null);
  const [present, setPresent] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastEvent, setLastEvent] = useState<PickEvent | null>(null);
  const [clockOffset, setClockOffset] = useState(0);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const refreshing = useRef(false);
  const queued = useRef(false);

  const refresh = useCallback(async () => {
    // Collapse a burst of change notifications into one round trip: while a
    // fetch is in flight, later callers just raise a flag and the in-flight
    // loop picks it up.
    if (refreshing.current) {
      queued.current = true;
      return;
    }
    refreshing.current = true;
    try {
      do {
        queued.current = false;
        try {
          const next = await fetchState(code);
          sessionIdRef.current = next.session.id;
          setState(next);
          setError(null);
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        }
        setLoading(false);
      } while (queued.current);
    } finally {
      refreshing.current = false;
    }
  }, [code]);

  // Server clock offset, so a blown deadline means the same thing everywhere.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const t0 = Date.now();
        const res = await fetch("/api/time", { cache: "no-store" });
        const { now } = (await res.json()) as { now: number };
        const rtt = Date.now() - t0;
        if (!cancelled) setClockOffset(now + rtt / 2 - Date.now());
      } catch {
        /* fall back to the local clock */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Realtime: presence for the roster, broadcast for picks, postgres changes
  // as the safety net for a client that missed a broadcast.
  const sessionId = state?.session.id ?? null;

  useEffect(() => {
    if (!sessionId) return;
    const supabase = getSupabase();
    const sid = sessionId;

    const channel = supabase.channel(`ww:${sid}`, {
      config: { presence: { key: repId ?? `spectator-${Math.random()}` } },
    });
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "pick" }, ({ payload }) => {
        setLastEvent(payload as PickEvent);
        void refresh();
      })
      .on("broadcast", { event: "state" }, () => {
        void refresh();
      })
      .on("presence", { event: "sync" }, () => {
        const st = channel.presenceState<{ rep_id?: string }>();
        const ids = new Set<string>();
        Object.values(st).forEach((entries) =>
          entries.forEach((e) => {
            if (e.rep_id) ids.add(e.rep_id);
          })
        );
        setPresent(ids);
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ww_sessions", filter: `id=eq.${sid}` },
        () => void refresh()
      );

    for (const table of ["ww_reps", "ww_leads", "ww_picks", "ww_commentary"]) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: `session_id=eq.${sid}` },
        () => void refresh()
      );
    }

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED" && repId) {
        void channel.track({ rep_id: repId, at: Date.now() });
        // Presence drives the live roster; this is the durable copy, so a
        // client that joins late still sees who is actually in the room.
        void supabase.rpc("ww_set_connected", {
          p_rep_id: repId,
          p_connected: true,
        });
      }
    });

    return () => {
      if (repId) {
        void supabase.rpc("ww_set_connected", {
          p_rep_id: repId,
          p_connected: false,
        });
      }
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [sessionId, repId, refresh]);

  const broadcast = useCallback(
    (event: string, payload: Record<string, unknown>) => {
      void channelRef.current?.send({ type: "broadcast", event, payload });
    },
    []
  );

  const claim = useCallback(
    async (
      leadId: string | null,
      pickingRepId: string,
      wasAuto = false
    ): Promise<PickResult> => {
      const supabase = getSupabase();
      if (!sessionIdRef.current) {
        return { ok: false, reason: "no_session" };
      }
      const { data, error: rpcErr } = await supabase.rpc("ww_make_pick", {
        p_session_id: sessionIdRef.current,
        p_rep_id: pickingRepId,
        p_lead_id: leadId,
        p_was_auto: wasAuto,
        p_expected_pick: null,
      });

      if (rpcErr) return { ok: false, reason: "no_session" };

      const result = data as PickResult;
      if (result.ok) {
        broadcast("pick", {
          pick_number: result.pick_number,
          rep_id: result.rep_id,
          lead_id: result.lead_id,
          was_auto: result.was_auto,
          complete: result.complete,
        });
      }
      await refresh();
      return result;
    },
    [broadcast, refresh]
  );

  const expire = useCallback(
    async (pickNumber: number): Promise<PickResult> => {
      const supabase = getSupabase();
      if (!sessionIdRef.current) return { ok: false, reason: "no_session" };

      const { data, error: rpcErr } = await supabase.rpc("ww_expire_pick", {
        p_session_id: sessionIdRef.current,
        p_pick_number: pickNumber,
      });
      if (rpcErr) return { ok: false, reason: "no_session" };

      const result = data as PickResult;
      if (result.ok) {
        broadcast("pick", {
          pick_number: result.pick_number,
          rep_id: result.rep_id,
          lead_id: result.lead_id,
          was_auto: true,
          complete: result.complete,
        });
      }
      await refresh();
      return result;
    },
    [broadcast, refresh]
  );

  const commentate = useCallback(
    async (pickNumber: number) => {
      await fetch("/api/commentary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: code.toUpperCase(), pickNumber }),
      });
      broadcast("state", { kind: "commentary" });
      await refresh();
    },
    [code, broadcast, refresh]
  );

  const start = useCallback(async () => {
    const supabase = getSupabase();
    if (!sessionIdRef.current) return { ok: false, reason: "no_session" };
    const { data, error: rpcErr } = await supabase.rpc("ww_start_draft", {
      p_session_id: sessionIdRef.current,
    });
    if (rpcErr) return { ok: false, reason: rpcErr.message };
    const result = data as { ok: boolean; reason?: string };
    if (result.ok) broadcast("state", { kind: "start" });
    await refresh();
    return result;
  }, [broadcast, refresh]);

  // Memoised: consumers schedule timers keyed on these callbacks, and a fresh
  // object every render would cancel them before they ever fired.
  return useMemo(
    () => ({
      state,
      present,
      error,
      loading,
      clockOffset,
      refresh,
      lastEvent,
      claim,
      expire,
      start,
      commentate,
      broadcast,
    }),
    [
      state,
      present,
      error,
      loading,
      clockOffset,
      refresh,
      lastEvent,
      claim,
      expire,
      start,
      commentate,
      broadcast,
    ]
  );
}
