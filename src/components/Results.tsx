"use client";

import { useMemo, useState } from "react";
import { FitBand } from "./FitBand";
import { ProspectSprite } from "./ProspectSprite";
import { ScoutSheet } from "./ScoutSheet";
import { IconBot } from "./Icons";
import { buildCsv } from "@/lib/csv";
import { leadsByRep, undrafted } from "@/lib/draft";
import { fitMid } from "@/lib/fit";
import { inkOn, initials, tint } from "@/lib/repColors";
import type { DraftState } from "@/lib/types";

export function Results({
  state,
  meId,
}: {
  state: DraftState;
  meId: string | null;
}) {
  const { session, reps, picks, commentary } = state;
  const left = useMemo(() => undrafted(state), [state]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const download = () => {
    const blob = new Blob([buildCsv(state)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `waiver-wire-${session.code}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const passes = picks.filter((p) => !p.lead_id);
  const autos = picks.filter((p) => p.was_auto);

  return (
    <main className="mx-auto max-w-[1500px] px-6 py-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p
            className="text-[11px] font-bold uppercase tracking-[0.22em]"
            style={{ color: "var(--live)" }}
          >
            Final · Room {session.code}
          </p>
          <h1 className="mt-1 text-5xl font-black tracking-[-0.035em]">
            The board is closed.
          </h1>
          <p className="mt-2 text-[13px]" style={{ color: "var(--text-muted)" }}>
            {session.rounds} rounds · {picks.length} picks ·{" "}
            {state.leads.length - left.length} leads claimed · {passes.length} passes ·{" "}
            {autos.length} on the clock
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {meId && (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="rounded-lg px-5 py-3 text-[12px] font-bold uppercase tracking-[0.12em] transition-transform hover:-translate-y-0.5"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              Your scout sheet
            </button>
          )}
          <button
            type="button"
            onClick={download}
            className="rounded-lg px-5 py-3 text-[12px] font-bold uppercase tracking-[0.12em] transition-transform hover:-translate-y-0.5"
            style={{
              background: "var(--surface)",
              color: "var(--text)",
              border: "1px solid var(--border-strong)",
            }}
          >
            Export CSV
          </button>
        </div>
      </header>

      {sheetOpen && meId && (
        <ScoutSheet
          state={state}
          repId={meId}
          onClose={() => setSheetOpen(false)}
        />
      )}

      {/* who took what */}
      <section
        className="grid gap-4"
        style={{
          gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))`,
        }}
      >
        {reps.map((rep) => {
          const mine = leadsByRep(state, rep.id);
          const seats = mine.reduce((n, l) => n + l.seats, 0);
          const repPasses = picks.filter(
            (p) => p.rep_id === rep.id && !p.lead_id
          ).length;

          return (
            <div
              key={rep.id}
              className="flex flex-col overflow-hidden rounded-xl"
              style={{
                background: "var(--surface)",
                border: `1px solid ${
                  rep.id === meId ? "var(--accent)" : "var(--border)"
                }`,
                boxShadow: "var(--shadow-card)",
              }}
            >
              <div
                className="flex items-center gap-2 px-3.5 py-3"
                style={{ background: tint(rep.color, 0.14) }}
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold"
                  style={{ background: rep.color, color: inkOn(rep.color) }}
                >
                  {initials(rep.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold leading-tight">
                    {rep.id === meId ? `${rep.name} (you)` : rep.name}
                  </p>
                  <p
                    className="tnum text-[10.5px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {mine.length} lead{mine.length === 1 ? "" : "s"} ·{" "}
                    {seats.toLocaleString()} seats
                    {repPasses ? ` · ${repPasses} pass${repPasses === 1 ? "" : "es"}` : ""}
                  </p>
                </div>
                {rep.is_bot && (
                  <IconBot
                    width={13}
                    height={13}
                    style={{ color: "var(--text-faint)" }}
                  />
                )}
              </div>

              <ul className="flex-1 divide-y" style={{ borderColor: "var(--border)" }}>
                {mine.length === 0 && (
                  <li
                    className="px-3.5 py-4 text-[12px] italic"
                    style={{ color: "var(--text-faint)" }}
                  >
                    Passed on everything.
                  </li>
                )}
                {mine.map((l) => (
                  <li key={l.id} className="flex gap-2.5 px-3.5 py-2.5">
                    {/* The roster, wearing this rep's colours. */}
                    <ProspectSprite
                      seed={l.company}
                      cell={1.35}
                      jersey={rep.color}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[12.5px] font-bold">
                          {l.company}
                        </span>
                        <span
                          className="tnum shrink-0 text-[10px] font-semibold"
                          style={{ color: "var(--text-faint)" }}
                        >
                          #{l.claimed_at_pick}
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <FitBand
                          low={l.fit_low}
                          high={l.fit_high}
                          size="sm"
                          ticks={false}
                        />
                      </div>
                      <p
                        className="tnum mt-1 text-[10.5px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {l.fit_low}–{l.fit_high} · {l.seats.toLocaleString()} seats ·{" "}
                        {l.industry}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {/* nobody wanted these */}
      <section className="mt-9">
        <h2 className="text-2xl font-black tracking-[-0.025em]">
          Nobody wanted these
        </h2>
        <p className="mt-1 text-[13px]" style={{ color: "var(--text-muted)" }}>
          {left.length} lead{left.length === 1 ? "" : "s"} went undrafted.
        </p>

        <div
          className="mt-4 overflow-hidden rounded-xl"
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
          }}
        >
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr
                className="text-[10px] font-bold uppercase tracking-[0.12em]"
                style={{
                  background: "var(--surface-2)",
                  color: "var(--text-faint)",
                }}
              >
                <th className="px-3.5 py-2.5">Company</th>
                <th className="px-3.5 py-2.5">Industry</th>
                <th className="px-3.5 py-2.5">Source</th>
                <th className="tnum px-3.5 py-2.5 text-right">Seats</th>
                <th className="px-3.5 py-2.5" style={{ width: 200 }}>
                  Fit
                </th>
                <th className="tnum px-3.5 py-2.5 text-right">Range</th>
              </tr>
            </thead>
            <tbody>
              {left
                .sort((a, b) => fitMid(b) - fitMid(a))
                .map((l) => (
                  <tr
                    key={l.id}
                    className="border-t"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <td className="px-3.5 py-2.5 font-bold">{l.company}</td>
                    <td
                      className="px-3.5 py-2.5"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {l.industry}
                    </td>
                    <td
                      className="px-3.5 py-2.5"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {l.source}
                    </td>
                    <td className="tnum px-3.5 py-2.5 text-right">
                      {l.seats.toLocaleString()}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <FitBand low={l.fit_low} high={l.fit_high} size="sm" />
                    </td>
                    <td
                      className="tnum px-3.5 py-2.5 text-right"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {l.fit_low}–{l.fit_high}
                    </td>
                  </tr>
                ))}
              {left.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3.5 py-6 text-center italic"
                    style={{ color: "var(--text-faint)" }}
                  >
                    The board was cleared out. Every lead found a home.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* the desk */}
      {commentary.length > 0 && (
        <section className="mt-9">
          <h2 className="text-2xl font-black tracking-[-0.025em]">
            From the desk
          </h2>
          <ol className="mt-4 space-y-2">
            {commentary.map((c) => (
              <li key={c.id} className="flex gap-3">
                <span
                  className="tnum shrink-0 pt-0.5 text-[10.5px] font-bold"
                  style={{ color: "var(--text-faint)" }}
                >
                  {c.pick_number}
                </span>
                <span className="text-[13px]" style={{ color: "var(--text-muted)" }}>
                  {c.text}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
