"use client";

import { FitBandRow } from "./FitBand";
import { ProspectSprite } from "./ProspectSprite";
import { IconKnown, IconUnknown, IconSeats, IconPin } from "./Icons";
import { inkOn, initials, tint } from "@/lib/repColors";
import type { Lead, Rep } from "@/lib/types";

function KnownChip({
  known,
  knownLabel,
  unknownLabel,
  dimmed,
}: {
  known: boolean;
  knownLabel: string;
  unknownLabel: string;
  dimmed?: boolean;
}) {
  const color = dimmed
    ? "var(--text-faint)"
    : known
    ? "var(--good)"
    : "var(--text-muted)";

  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium leading-none"
      style={{
        color,
        background: known ? "transparent" : "var(--surface-sunk)",
        border: `1px solid ${known ? "transparent" : "var(--border)"}`,
      }}
      title={known ? knownLabel : unknownLabel}
    >
      {known ? (
        <IconKnown width={12} height={12} />
      ) : (
        <IconUnknown width={12} height={12} />
      )}
      {known ? knownLabel : unknownLabel}
    </span>
  );
}

export interface LeadCardProps {
  lead: Lead;
  /** The rep who claimed it, if any. */
  claimant?: Rep | null;
  /** Provide to make the card claimable. */
  onClaim?: (lead: Lead) => void;
  /** True when this client is on the clock. */
  interactive?: boolean;
  /** Board position, 1-based. Shown as a rank chip. */
  rank?: number;
  /** Highlight as a personal-profile match. */
  matchesProfile?: boolean;
  /** Optimistic in-flight state after clicking. */
  pending?: boolean;
}

export function LeadCard({
  lead,
  claimant,
  onClaim,
  interactive = false,
  rank,
  matchesProfile = false,
  pending = false,
}: LeadCardProps) {
  const claimed = Boolean(lead.claimed_by);
  const clickable = interactive && !claimed && !pending && Boolean(onClaim);
  const stripe = claimant?.color;

  return (
    <div
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? () => onClaim?.(lead) : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClaim?.(lead);
              }
            }
          : undefined
      }
      className={[
        "group relative flex h-full flex-col overflow-hidden rounded-xl transition-all duration-200",
        clickable
          ? "cursor-pointer hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2"
          : "",
        claimed ? "ww-slam" : "",
      ].join(" ")}
      style={{
        background: claimed ? "var(--surface-2)" : "var(--surface)",
        border: "1px solid var(--border)",
        boxShadow: claimed ? "none" : "var(--shadow-card)",
        opacity: claimed ? 0.78 : pending ? 0.6 : 1,
      }}
    >
      {/* Rep stripe. The one piece of colour a claimed card keeps. */}
      {claimed && stripe && (
        <span
          className="absolute inset-y-0 left-0 w-1"
          style={{ background: stripe }}
        />
      )}

      {/* header */}
      <div className="flex items-start gap-2 px-3.5 pt-3.5">
        {/* The prospect. Wears the claiming rep's colours once drafted. */}
        <ProspectSprite seed={lead.company} jersey={stripe} jitter />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {rank !== undefined && !claimed && (
              <span
                className="tnum shrink-0 rounded px-1 py-0.5 text-[9.5px] font-bold leading-none"
                style={{
                  background: "var(--surface-sunk)",
                  color: "var(--text-faint)",
                }}
              >
                {rank}
              </span>
            )}
            {matchesProfile && !claimed && (
              <span
                className="shrink-0 rounded px-1 py-0.5 text-[9.5px] font-bold uppercase leading-none tracking-[0.06em]"
                style={{
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                }}
                title="Matches your industry and deal-size profile"
              >
                Your fit
              </span>
            )}
            <h3
              className="truncate text-[15px] font-bold leading-tight tracking-[-0.01em]"
              style={{
                color: claimed ? "var(--text-muted)" : "var(--text)",
                textDecoration: claimed ? "line-through" : undefined,
                textDecorationThickness: claimed ? "1.5px" : undefined,
              }}
              title={lead.company}
            >
              {lead.company}
            </h3>
          </div>
          <div
            className="mt-1 flex items-center gap-2 text-[11px]"
            style={{ color: "var(--text-muted)" }}
          >
            <span className="truncate font-medium">{lead.industry}</span>
            <span style={{ color: "var(--text-faint)" }}>·</span>
            <span className="inline-flex items-center gap-1 truncate">
              <IconPin width={11} height={11} />
              {lead.geography}
            </span>
          </div>
        </div>

        <span
          className="tnum inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-bold leading-none"
          style={{
            background: "var(--surface-sunk)",
            color: claimed ? "var(--text-faint)" : "var(--text)",
          }}
          title={`${lead.seats.toLocaleString()} seats`}
        >
          <IconSeats width={12} height={12} />
          {lead.seats.toLocaleString()}
        </span>
      </div>

      {/* source. A claimed card keeps exactly one colour: the rep's. */}
      <div className="px-3.5 pt-2.5">
        <span
          className="inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]"
          style={{
            background: claimed ? "var(--surface-sunk)" : "var(--accent-soft)",
            color: claimed ? "var(--text-faint)" : "var(--accent)",
          }}
        >
          {lead.source}
        </span>
      </div>

      {/* signal — fixed to three lines so every card in a row lines up */}
      <p
        className="mt-2 line-clamp-3 min-h-[3.1rem] px-3.5 text-[11.5px] leading-[1.45]"
        style={{ color: claimed ? "var(--text-faint)" : "var(--text-muted)" }}
      >
        {lead.signal}
      </p>

      {/* The important bit. Everything above it is fixed height, so the bands
          line up across a row and can be compared at a glance — which is the
          whole reason the board is a grid. */}
      <div className="px-3.5 pt-3">
        <FitBandRow low={lead.fit_low} high={lead.fit_high} dimmed={claimed} />
      </div>

      {/* what we know and what we don't */}
      <div className="mt-auto flex flex-wrap gap-1 px-3 pb-3 pt-3">
        <KnownChip
          known={lead.budget_known}
          knownLabel="Budget stated"
          unknownLabel="No budget"
          dimmed={claimed}
        />
        <KnownChip
          known={lead.title_known}
          knownLabel="Title clear"
          unknownLabel="Title unclear"
          dimmed={claimed}
        />
        <KnownChip
          known={lead.size_verified}
          knownLabel="Size verified"
          unknownLabel="Size unverified"
          dimmed={claimed}
        />
      </div>

      {/* claimed ribbon */}
      {claimed && claimant && (
        <div
          className="flex items-center gap-2 px-3 py-2"
          style={{
            background: tint(claimant.color, 0.14),
            borderTop: `1px solid ${tint(claimant.color, 0.35)}`,
          }}
        >
          <span
            className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold"
            style={{
              background: claimant.color,
              color: inkOn(claimant.color),
            }}
          >
            {initials(claimant.name)}
          </span>
          <span
            className="truncate text-[11px] font-bold uppercase tracking-[0.06em]"
            style={{ color: "var(--text)" }}
          >
            {claimant.name}
          </span>
          <span
            className="tnum ml-auto shrink-0 text-[10.5px] font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Pick {lead.claimed_at_pick}
          </span>
        </div>
      )}

      {/* claim affordance */}
      {clickable && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-full items-center justify-center py-2 text-[11px] font-bold uppercase tracking-[0.12em] transition-transform duration-200 group-hover:translate-y-0"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          Claim this lead
        </div>
      )}
    </div>
  );
}
