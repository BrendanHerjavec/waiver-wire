"use client";

import { isMuted } from "./sound";

/**
 * The announcer.
 *
 * Lines are spoken one at a time, in order — an announcer who talks over
 * themselves is worse than one who says nothing. If a pick lands while a line
 * is still playing, the new line waits its turn rather than cutting in.
 *
 * Silent by default: with no ElevenLabs key the route returns 204 and this
 * quietly does nothing.
 */

/**
 * The on-screen line is typeset; the spoken one should not be. An en dash
 * between numbers is a range, an em dash is a beat, and neither reads well
 * when a synthesiser meets it literally.
 */
function forSpeech(text: string) {
  return text
    .replace(/(\d)\s*[–-]\s*(\d)/g, "$1 to $2")
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

const queue: string[] = [];
const spoken = new Set<string>();
let playing: HTMLAudioElement | null = null;
let draining = false;
let enabled = true;

async function fetchLine(text: string): Promise<string | null> {
  const res = await fetch("/api/speak", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });

  // 204 means no key configured, or the upstream call failed. Stay quiet, and
  // stop asking for the rest of this session.
  if (res.status === 204) {
    enabled = false;
    return null;
  }
  if (!res.ok) return null;

  const blob = await res.blob();
  if (blob.size === 0) return null;
  return URL.createObjectURL(blob);
}

async function drain() {
  if (draining) return;
  draining = true;

  try {
    while (queue.length) {
      const text = queue.shift()!;
      if (!enabled || isMuted()) continue;

      let url: string | null = null;
      try {
        url = await fetchLine(forSpeech(text));
      } catch {
        url = null;
      }
      if (!url) continue;

      // Muting while the line was being synthesised should still silence it.
      if (isMuted()) {
        URL.revokeObjectURL(url);
        continue;
      }

      await new Promise<void>((resolve) => {
        const audio = new Audio(url);
        audio.volume = 0.9;
        playing = audio;

        const done = () => {
          if (playing === audio) playing = null;
          URL.revokeObjectURL(url);
          resolve();
        };

        audio.addEventListener("ended", done, { once: true });
        audio.addEventListener("error", done, { once: true });
        // Autoplay can be refused until the page has been interacted with.
        void audio.play().catch(done);
      });
    }
  } finally {
    draining = false;
  }
}

/** Queue a line. Repeats of a line already spoken are ignored. */
export function announce(text: string) {
  const line = text.trim();
  if (!line || !enabled || spoken.has(line)) return;
  spoken.add(line);
  queue.push(line);
  void drain();
}

/** Cut the announcer off — leaving the room, or restarting a demo. */
export function stopAnnouncing() {
  queue.length = 0;
  if (playing) {
    playing.pause();
    playing = null;
  }
}

/** Forget what has been said, so a fresh draft can reuse the same lines. */
export function resetAnnouncer() {
  stopAnnouncing();
  spoken.clear();
  enabled = true;
}
