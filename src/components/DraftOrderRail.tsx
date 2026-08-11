"use client";

import { useEffect, useRef } from "react";
import { draftOrder, roundOf, totalPicks } from "@/lib/draft";
import { inkOn, initials, tint } from "@/lib/repColors";
import type { DraftState } from "@/lib/types";

/**
 * The snake, laid out flat. Every pick in the draft, in order, with what
 * happened in each slot. It is how a viewer sees that round two runs
 * backwards without anyone explaining it.
 */
export function DraftOrderRail({
  state,
  meId,
}: {
  state: DraftState;
  meId: string | null;
}) {
  const { session, reps, picks, leads } = state;
  const order = draftOrder(session);
  const current = session.current_pick;
  const activeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [current]);

  const byPick = new Map(picks.map((p) => [p.pick_number, p]));
  const leadById = new Map(leads.map((l) => [l.id, l]));

  return (
    <div
      className="flex items-stretch gap-1.5 overflow-x-auto px-6 py-3"
      style={{
        background: "var(--surface-2)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {order.map((position, idx) => {
        const pickNo = idx + 1;
        const rep = reps.find((r) => r.draft_position === position);
        const pick = byPick.get(pickNo);
        const lead = pick?.lead_id ? leadById.get(pick.lead_id) : null;
        const isCurrent = pickNo === current && session.status === "live";
        const isDone = pickNo < current;
        const round = roundOf(pickNo, session.roster_size);
        // First slot of each round gets the R1 / R2 divider.
        const showRound =
          idx === 0 || round !== roundOf(pickNo - 1, session.roster_size);

        return (
          <div key={pickNo} className="flex items-stretch gap-1.5">
            {showRound && (
              <div
                className="flex shrink-0 items-center px-2 text-[10px] font-black uppercase tracking-[0.1em]"
                style={{ color: "var(--text-faint)" }}
              >
                R{round}
              </div>
            )}

            <div
              ref={isCurrent ? activeRef : undefined}
              className={[
                "flex w-[132px] shrink-0 flex-col gap-1 rounded-lg px-2 py-1.5 transition-all",
                isCurrent ? "ww-slam" : "",
              ].join(" ")}
              style={{
                background: isCurrent
                  ? tint(rep?.color ?? "#888", 0.18)
                  : "var(--surface)",
                border: `1px solid ${
                  isCurrent ? (rep?.color ?? "var(--accent)") : "var(--border)"
                }`,
                opacity: isDone ? 0.72 : 1,
              }}
              title={
                lead
                  ? `${rep?.name} took ${lead.company}`
                  : pick
                  ? `${rep?.name} passed`
                  : `${rep?.name} picks ${pickNo}`
              }
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="tnum text-[9.5px] font-bold"
                  style={{ color: "var(--text-faint)" }}
                >
                  {pickNo}
                </span>
                <span
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[7.5px] font-bold"
                  style={{
                    background: rep?.color ?? "var(--border)",
                    color: inkOn(rep?.color ?? "#888888"),
                  }}
                >
                  {initials(rep?.name ?? "?")}
                </span>
                <span
                  className="truncate text-[10.5px] font-bold"
                  style={{
                    color:
                      rep?.id === meId ? "var(--accent)" : "var(--text-muted)",
                  }}
                >
                  {rep?.id === meId ? "You" : rep?.name.split(" ")[0]}
                </span>
              </div>

              <span
                className="truncate text-[10px] leading-tight"
                style={{
                  color: lead
                    ? "var(--text)"
                    : pick
                    ? "var(--text-faint)"
                    : "var(--text-faint)",
                  fontStyle: pick && !lead ? "italic" : undefined,
                }}
              >
                {lead
                  ? lead.company
                  : pick
                  ? "passed"
                  : isCurrent
                  ? "on the clock"
                  : "—"}
              </span>
            </div>
          </div>
        );
      })}

      <div
        className="flex shrink-0 items-center px-3 text-[10px] font-bold uppercase tracking-[0.1em]"
        style={{ color: "var(--text-faint)" }}
      >
        {Math.min(current - 1, totalPicks(session))} / {totalPicks(session)} in
      </div>
    </div>
  );
}
