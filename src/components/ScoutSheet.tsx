"use client";

import { useMemo } from "react";
import { ProspectSprite } from "./ProspectSprite";
import { buildScoutSheet } from "@/lib/scoutSheet";
import { initials } from "@/lib/repColors";
import type { DraftState } from "@/lib/types";

/**
 * The scout sheet — one page, one rep, made to be printed.
 *
 * Deliberately not built out of the app's design tokens. A sheet is paper: it
 * is white in a dark room and white in a light one, and it has to survive being
 * sent to a printer that knows nothing about `prefers-color-scheme`. So the
 * palette here is fixed, and the only colour that moves is the rep's.
 *
 * Laid out at 8.5 × 11 inches so the browser's own "Save as PDF" produces the
 * page rather than an approximation of it. The print rules live in globals.css.
 */

const INK = "#10131c";
const MUTED = "#5b6175";
const FAINT = "#8b91a4";
const RULE = "#d9dce6";
const RULE_STRONG = "#b9bece";
const PANEL = "#fbfcfe";
const SUNK = "#eceef4";

function Rail({ low, high, color }: { low: number; high: number; color: string }) {
  return (
    <div
      style={{
        height: 6,
        borderRadius: 3,
        background: SUNK,
        position: "relative",
        overflow: "hidden",
        minWidth: 70,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: `${low}%`,
          width: `${high - low}%`,
          borderRadius: 3,
          background: color,
          opacity: 0.9,
        }}
      />
    </div>
  );
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        margin: "14px 0 5px",
        fontSize: 9,
        fontWeight: 900,
        letterSpacing: "0.2em",
        textTransform: "uppercase",
        color: INK,
      }}
    >
      {children}
      <span style={{ flex: 1, height: 1, background: RULE }} />
    </div>
  );
}

export function ScoutSheet({
  state,
  repId,
  onClose,
}: {
  state: DraftState;
  repId: string;
  onClose: () => void;
}) {
  const sheet = useMemo(() => buildScoutSheet(state, repId), [state, repId]);
  if (!sheet) return null;

  const { rep, roster, seats, passes, autos, industries, measurables, grade, awards, report } =
    sheet;
  const color = rep.color;

  const vitals: Array<[string, string]> = [
    ["Draft position", `#${rep.draft_position} of ${state.reps.length}`],
    ["Picks made", `${roster.length} of ${state.session.rounds}`],
    ["Seats drafted", seats.toLocaleString()],
    ["Industries", industries],
    ["Passes", String(passes)],
    ["On the clock", String(autos)],
  ];

  return (
    <div
      className="fixed inset-0 z-50 overflow-auto"
      style={{ background: "rgb(10 12 18 / 0.82)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`Scout sheet for ${rep.name}`}
    >
      {/* controls — never printed */}
      <div className="ww-no-print sticky top-0 z-10 flex justify-center gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em]"
          style={{ background: "#fff", color: INK }}
        >
          Print / Save as PDF
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em]"
          style={{ background: "rgb(255 255 255 / 0.12)", color: "#fff" }}
        >
          Close
        </button>
      </div>

      <div className="flex justify-center px-4 pb-10">
        <div
          id="ww-scout"
          className="tnum"
          style={{
            width: "8.5in",
            minHeight: "11in",
            background: "#fff",
            color: INK,
            padding: "0.42in 0.46in",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 18px 50px -12px rgb(0 0 0 / 0.6)",
          }}
        >
          {/* ── masthead ─────────────────────────────────────────────── */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div
                style={{
                  fontSize: 8.5,
                  fontWeight: 800,
                  letterSpacing: "0.28em",
                  textTransform: "uppercase",
                  color: FAINT,
                }}
              >
                Waiver Wire · Post-Draft Scout Sheet
              </div>
              <h1
                style={{
                  fontSize: 38,
                  fontWeight: 900,
                  letterSpacing: "-0.035em",
                  lineHeight: 0.94,
                  margin: "3px 0 0",
                  textTransform: "uppercase",
                }}
              >
                {rep.name}
              </h1>
            </div>
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontSize: 8.5,
                  fontWeight: 800,
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                  color: FAINT,
                }}
              >
                Overall Grade
              </div>
              <div
                style={{
                  fontSize: 34,
                  fontWeight: 900,
                  letterSpacing: "-0.04em",
                  lineHeight: 1,
                  color,
                }}
              >
                {grade}
              </div>
            </div>
          </div>

          <div style={{ height: 5, background: color, marginTop: 8 }} />

          {/* ── portrait and vitals ──────────────────────────────────── */}
          <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
            <div
              style={{
                width: 132,
                flexShrink: 0,
                border: `1px solid ${RULE}`,
                borderRadius: 4,
                background: PANEL,
                position: "relative",
                overflow: "hidden",
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                paddingBottom: 6,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "repeating-linear-gradient(to right, transparent 0 21px, #e3e6ef 21px 22px)",
                }}
              />
              <div style={{ position: "relative" }}>
                <ProspectSprite
                  seed={roster[0]?.company ?? rep.name}
                  cell={8.6}
                  jersey={color}
                />
              </div>
            </div>

            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              {vitals.map(([k, v], i) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 12,
                    padding: "5px 0",
                    borderBottom: i === vitals.length - 1 ? "none" : `1px dotted ${RULE}`,
                  }}
                >
                  <span
                    style={{
                      fontSize: 8.5,
                      fontWeight: 800,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: FAINT,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {k}
                  </span>
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 800,
                      letterSpacing: "-0.01em",
                      textAlign: "right",
                    }}
                  >
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* ── measurables ──────────────────────────────────────────── */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6, marginTop: 12 }}>
            {measurables.map((m) => (
              <div
                key={m.label}
                style={{
                  border: `1px solid ${RULE}`,
                  borderRadius: 4,
                  padding: "7px 6px 6px",
                  textAlign: "center",
                  background: PANEL,
                }}
              >
                <div
                  style={{
                    fontSize: 7.5,
                    fontWeight: 800,
                    letterSpacing: "0.13em",
                    textTransform: "uppercase",
                    color: FAINT,
                  }}
                >
                  {m.label}
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.05, marginTop: 2 }}>
                  {m.value}
                </div>
                <div style={{ fontSize: 7, color: "#a4aab9", lineHeight: 1.25, marginTop: 3 }}>
                  {m.caption}
                </div>
              </div>
            ))}
          </div>

          {/* ── the roster ───────────────────────────────────────────── */}
          <SectionHead>The Roster</SectionHead>
          {roster.length === 0 ? (
            <p style={{ fontSize: 10, fontStyle: "italic", color: FAINT, margin: 0 }}>
              Passed on everything. There is no roster to show.
            </p>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
              <thead>
                <tr>
                  {["", "Company", "Industry", "Pick", "Fit", "Range", "Seats"].map((h, i) => (
                    <th
                      key={h + i}
                      style={{
                        fontSize: 7.5,
                        fontWeight: 800,
                        letterSpacing: "0.13em",
                        textTransform: "uppercase",
                        color: FAINT,
                        textAlign: i >= 3 && i !== 4 ? "right" : "left",
                        padding: "0 4px 4px",
                        borderBottom: `1px solid ${RULE_STRONG}`,
                        width: i === 0 ? 22 : i === 4 ? 92 : undefined,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {roster.map((l) => (
                  <tr key={l.id}>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}` }}>
                      <ProspectSprite seed={l.company} cell={1.35} jersey={color} />
                    </td>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}`, fontWeight: 800, fontSize: 10.5 }}>
                      {l.company}
                    </td>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}`, color: MUTED }}>
                      {l.industry}
                    </td>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}`, textAlign: "right", fontWeight: 700 }}>
                      #{l.claimed_at_pick}
                    </td>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}` }}>
                      <Rail low={l.fit_low} high={l.fit_high} color={color} />
                    </td>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}`, textAlign: "right", color: MUTED }}>
                      {l.fit_low}–{l.fit_high}
                    </td>
                    <td style={{ padding: 4, borderBottom: `1px solid ${SUNK}`, textAlign: "right", fontWeight: 700 }}>
                      {l.seats.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* ── awards ───────────────────────────────────────────────── */}
          {awards.length > 0 && (
            <>
              <SectionHead>Awards</SectionHead>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
                {awards.map((a) => (
                  <div
                    key={a.label}
                    style={{
                      border: `1px solid ${RULE}`,
                      borderLeft: `3px solid ${color}`,
                      borderRadius: 3,
                      padding: "6px 8px",
                      background: PANEL,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 7,
                        fontWeight: 800,
                        letterSpacing: "0.14em",
                        textTransform: "uppercase",
                        color: FAINT,
                      }}
                    >
                      {a.label}
                    </div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, marginTop: 2, letterSpacing: "-0.01em" }}>
                      {a.value}
                    </div>
                    <div style={{ fontSize: 8, color: FAINT, marginTop: 1, lineHeight: 1.3 }}>
                      {a.note}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ── the write-up ─────────────────────────────────────────── */}
          <SectionHead>Scouting Report</SectionHead>
          <p style={{ fontSize: 9.5, lineHeight: 1.5, color: "#3d4354", margin: "5px 0 0" }}>
            {report}
          </p>

          {/* ── footer ───────────────────────────────────────────────── */}
          <div
            style={{
              marginTop: "auto",
              paddingTop: 12,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              fontSize: 7.5,
              letterSpacing: "0.13em",
              textTransform: "uppercase",
              color: "#a4aab9",
              fontWeight: 700,
            }}
          >
            <span>
              Room {state.session.code} · {state.session.rounds} rounds ·{" "}
              {state.reps.length} reps · {state.leads.length} leads
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  background: color,
                  color: "#fff",
                  fontSize: 6.5,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  letterSpacing: 0,
                }}
              >
                {initials(rep.name)}
              </span>
              Waiver Wire
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
