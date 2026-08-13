"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Lobby } from "./Lobby";
import { DraftRoom } from "./DraftRoom";
import { Results } from "./Results";
import { RoomHeader } from "./RoomHeader";
import { DEMO_CODE, useLocalDraft } from "@/lib/localDraft";
import { primeAudio } from "@/lib/sound";
import { resetAnnouncer, stopAnnouncing } from "@/lib/speech";
import { useCommentary } from "@/lib/useCommentary";
import type { BotPersonality } from "@/lib/types";

const ME = "rep-1";

export function DemoRoom() {
  // Opens with a full room so the demo is one click from a draft.
  //
  // The player gets a real name rather than "You" because the announcer reads
  // this name out loud, and "You gets Bright Harbor Schools" is not a sentence.
  // Nothing on screen changes: the rail, the board and the results all
  // substitute "You" for whichever seat is yours.
  const draft = useLocalDraft("Casey Mora", 5);
  const { state, addBot, removeBot, reset, skipToEnd } = draft;
  // Above the screen switch, so the final pick still gets a line.
  const commentaryPending = useCommentary(draft, true);

  useEffect(() => {
    const on = () => primeAudio();
    window.addEventListener("pointerdown", on, { once: true });
    return () => window.removeEventListener("pointerdown", on);
  }, []);

  return (
    <div className="ww-backdrop flex min-h-screen flex-col">
      <RoomHeader
        code={DEMO_CODE}
        status={state.session.status}
        right={
          <div className="flex items-center gap-2">
            <span
              className="rounded px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em]"
              style={{
                background: "var(--warn)",
                color: "#0b0d13",
              }}
              title="Runs entirely in this browser. No database, no API key."
            >
              No database
            </span>
            {state.session.status === "live" && (
              <button
                type="button"
                onClick={() => {
                  stopAnnouncing();
                  skipToEnd();
                }}
                title="Fill in the remaining picks and jump straight to the results"
                className="rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em]"
                style={{
                  background: "var(--accent)",
                  color: "var(--accent-ink)",
                }}
              >
                Skip to results
              </button>
            )}
            {state.session.status !== "lobby" && (
              <button
                type="button"
                onClick={() => {
                  resetAnnouncer();
                  reset();
                }}
                className="rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em]"
                style={{
                  background: "var(--surface-sunk)",
                  color: "var(--text-muted)",
                  border: "1px solid var(--border)",
                }}
              >
                Restart
              </button>
            )}
            <Link
              href="/"
              className="rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em]"
              style={{
                background: "var(--surface-sunk)",
                color: "var(--text-muted)",
                border: "1px solid var(--border)",
              }}
            >
              Exit
            </Link>
          </div>
        }
      />

      {state.session.status === "lobby" && (
        <>
          <div className="mx-auto w-full max-w-5xl px-6 pt-6">
            <div
              className="rounded-lg px-3.5 py-3 text-[12.5px]"
              style={{
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                color: "var(--text-muted)",
              }}
            >
              <strong style={{ color: "var(--text)" }}>
                This is the whole app, running in your browser.
              </strong>{" "}
              You are on the clock at position 1 and the other five seats are
              bots. Nothing is stored, nothing is sent anywhere. The one thing
              it cannot show you is two people racing for the same card — that
              is the part Postgres arbitrates.
            </div>
          </div>
          <Lobby
            state={state}
            code={DEMO_CODE}
            meId={ME}
            isHost
            present={draft.present}
            onStart={draft.start}
            onChanged={() => {}}
            onAddBot={(p?: BotPersonality, fillTo?: number) => addBot(p, fillTo)}
            onRemoveBot={removeBot}
          />
        </>
      )}

      {state.session.status === "live" && (
        <DraftRoom
          draft={draft}
          meId={ME}
          isHost
          commentaryPending={commentaryPending}
        />
      )}

      {state.session.status === "complete" && (
        <Results state={state} meId={ME} />
      )}
    </div>
  );
}
