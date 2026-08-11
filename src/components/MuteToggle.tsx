"use client";

import { useSyncExternalStore } from "react";
import { IconMuted, IconSpeaker } from "./Icons";
import { isMuted, onMuteChange, primeAudio, setMuted } from "@/lib/sound";
import { stopAnnouncing } from "@/lib/speech";

export function MuteToggle() {
  // The preference lives in localStorage, outside React. Subscribing to it is
  // what keeps the server render (always unmuted) from diverging on hydration.
  const muted = useSyncExternalStore(
    onMuteChange,
    isMuted,
    () => false
  );

  return (
    <button
      type="button"
      onClick={() => {
        primeAudio();
        // Muting mid-sentence should stop the announcer, not just the effects.
        if (!muted) stopAnnouncing();
        setMuted(!muted);
      }}
      title={muted ? "Sound off" : "Sound on"}
      aria-pressed={muted}
      className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
      style={{
        background: "var(--surface-sunk)",
        border: "1px solid var(--border)",
        color: muted ? "var(--text-faint)" : "var(--text-muted)",
      }}
    >
      {muted ? <IconMuted /> : <IconSpeaker />}
    </button>
  );
}
