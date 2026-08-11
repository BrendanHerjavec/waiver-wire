"use client";

import { useEffect, useRef, useState } from "react";
import type { UseDraft } from "./useDraft";

/**
 * Drives the analyst desk. Host client only, so we never pay twice for a line.
 *
 * This lives ABOVE the draft-room / results switch on purpose. The final pick
 * is what flips the session to complete, so a desk that lives inside the draft
 * room unmounts before it can describe the pick that ended the draft — every
 * draft closed without a closing line.
 *
 * It also walks the picks in order rather than only ever describing the newest
 * one: two bots can land inside a single refresh, and only looking at the last
 * one silently drops the pick before it.
 */
export function useCommentary(draft: UseDraft, isHost: boolean): boolean {
  const [pending, setPending] = useState(false);
  const requested = useRef(new Set<number>());

  const picks = draft.state?.picks;
  const commentary = draft.state?.commentary;
  const { commentate } = draft;

  useEffect(() => {
    if (!isHost || !picks || !commentary) return;

    const spokenFor = new Set(commentary.map((c) => c.pick_number));
    const next = picks.find(
      (p) => !spokenFor.has(p.pick_number) && !requested.current.has(p.pick_number)
    );
    if (!next) return;

    requested.current.add(next.pick_number);
    setPending(true);

    void (async () => {
      try {
        await commentate(next.pick_number);
      } catch {
        // A quiet desk is better than a broken draft. Not retried — a failing
        // key would otherwise spin here for the rest of the session.
      } finally {
        setPending(false);
      }
    })();
  }, [isHost, picks, commentary, commentate]);

  return pending;
}
