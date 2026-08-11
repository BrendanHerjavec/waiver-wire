"use client";

import type { Commentary } from "@/lib/types";

/**
 * The analyst desk. One line between picks, referencing what just happened
 * and what is still sitting on the board.
 */
export function CommentaryBar({
  commentary,
  pending,
}: {
  commentary: Commentary[];
  pending: boolean;
}) {
  const latest = commentary[commentary.length - 1];

  return (
    <footer
      className="sticky bottom-0 z-30 px-6 py-3"
      style={{
        background: "var(--surface)",
        borderTop: "1px solid var(--border)",
      }}
    >
      <div className="mx-auto flex max-w-[1600px] items-center gap-4">
        <span
          className="shrink-0 rounded px-2 py-1 text-[9.5px] font-black uppercase tracking-[0.14em]"
          style={{ background: "var(--live)", color: "#fff" }}
        >
          Analyst
        </span>

        {latest ? (
          <p
            key={latest.id}
            className="ww-rise min-w-0 flex-1 truncate text-[15px] font-medium leading-snug"
            style={{ color: "var(--text)" }}
            title={latest.text}
          >
            {latest.text}
          </p>
        ) : (
          <p
            className="min-w-0 flex-1 text-[14px] italic"
            style={{ color: "var(--text-faint)" }}
          >
            {pending ? "Reading the board…" : "Waiting on the first pick."}
          </p>
        )}

        {pending && latest && (
          <span
            className="ww-pulse shrink-0 text-[10px] font-bold uppercase tracking-[0.12em]"
            style={{ color: "var(--text-faint)" }}
          >
            •••
          </span>
        )}

        {latest && (
          <span
            className="tnum shrink-0 text-[10.5px] font-semibold"
            style={{ color: "var(--text-faint)" }}
          >
            after pick {latest.pick_number}
          </span>
        )}
      </div>
    </footer>
  );
}
