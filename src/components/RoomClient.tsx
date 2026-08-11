"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Lobby } from "./Lobby";
import { DraftRoom } from "./DraftRoom";
import { Results } from "./Results";
import { RoomHeader } from "./RoomHeader";
import { JoinPrompt } from "./JoinPrompt";
import { useHydrated, useIsHost, useRepId } from "@/lib/identity";
import { useDraft } from "@/lib/useDraft";
import { useCommentary } from "@/lib/useCommentary";
import { primeAudio } from "@/lib/sound";

export function RoomClient({ code }: { code: string }) {
  const repId = useRepId(code);
  const host = useIsHost(code);
  const ready = useHydrated();

  const draft = useDraft(code, repId);
  const hostByRecord = draft.state?.session.host_rep_id === repId;
  // The desk sits here, above the lobby / draft / results switch, so the pick
  // that ends the draft still gets a line.
  const commentaryPending = useCommentary(draft, host || hostByRecord);
  const { state, error, loading } = draft;

  // Any interaction is enough to let the browser play sound later.
  useEffect(() => {
    const on = () => primeAudio();
    window.addEventListener("pointerdown", on, { once: true });
    return () => window.removeEventListener("pointerdown", on);
  }, []);

  if (!ready || loading) {
    return (
      <main className="ww-backdrop flex min-h-screen items-center justify-center">
        <p
          className="ww-pulse text-[12px] font-bold uppercase tracking-[0.2em]"
          style={{ color: "var(--text-faint)" }}
        >
          Loading the room…
        </p>
      </main>
    );
  }

  if (error || !state) {
    return (
      <main className="ww-backdrop flex min-h-screen items-center justify-center px-6">
        <div
          className="max-w-md rounded-xl p-6 text-center"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <p
            className="text-[11px] font-bold uppercase tracking-[0.16em]"
            style={{ color: "var(--live)" }}
          >
            Cannot open room {code}
          </p>
          <p className="mt-2 text-[13px]" style={{ color: "var(--text-muted)" }}>
            {error ?? "Something went wrong."}
          </p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-lg px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.1em]"
            style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
          >
            Back to the start
          </Link>
        </div>
      </main>
    );
  }

  const me = state.reps.find((r) => r.id === repId) ?? null;
  const isHost = host || state.session.host_rep_id === repId;

  // Someone opened the link without joining. Let them in if there is still a
  // lobby; otherwise they watch.
  if (!me && state.session.status === "lobby") {
    return (
      <>
        <RoomHeader code={code} status={state.session.status} />
        {/* rememberRep() notifies the identity store, so repId updates itself. */}
        <JoinPrompt code={code} onJoined={() => void draft.refresh()} />
      </>
    );
  }

  return (
    <div className="ww-backdrop flex min-h-screen flex-col">
      <RoomHeader
        code={code}
        status={state.session.status}
        right={
          !me && (
            <span
              className="rounded px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em]"
              style={{
                background: "var(--surface-sunk)",
                color: "var(--text-faint)",
              }}
            >
              Watching
            </span>
          )
        }
      />

      {state.session.status === "lobby" && (
        <Lobby
          state={state}
          code={code}
          meId={repId}
          isHost={isHost}
          present={draft.present}
          onStart={draft.start}
          onChanged={() => {
            draft.broadcast("state", { kind: "roster" });
            void draft.refresh();
          }}
        />
      )}

      {state.session.status === "live" && (
        <DraftRoom
          draft={draft}
          meId={repId}
          isHost={isHost}
          commentaryPending={commentaryPending}
        />
      )}

      {state.session.status === "complete" && (
        <Results state={state} meId={repId} />
      )}
    </div>
  );
}
