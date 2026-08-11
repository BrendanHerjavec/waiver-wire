"use client";

import { PROFILE_INDUSTRIES } from "@/lib/profiles";
import { SEAT_BAND_LABEL, type SeatBand } from "@/lib/fit";

const BANDS: SeatBand[] = ["small", "mid", "enterprise"];

/**
 * Two questions asked once, at join. They are the whole personalisation
 * story: the board arrives sorted so a rep who prepared nothing still opens
 * on their best options.
 */
export function ProfilePicker({
  industries,
  seatBand,
  onIndustries,
  onSeatBand,
  max = 3,
}: {
  industries: string[];
  seatBand: SeatBand;
  onIndustries: (next: string[]) => void;
  onSeatBand: (next: SeatBand) => void;
  max?: number;
}) {
  const toggle = (name: string) => {
    if (industries.includes(name)) {
      onIndustries(industries.filter((i) => i !== name));
    } else if (industries.length < max) {
      onIndustries([...industries, name]);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label
          className="text-[10px] font-bold uppercase tracking-[0.14em]"
          style={{ color: "var(--text-faint)" }}
        >
          Your patch — pick up to {max}
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PROFILE_INDUSTRIES.map((name) => {
            const on = industries.includes(name);
            const full = !on && industries.length >= max;
            return (
              <button
                key={name}
                type="button"
                onClick={() => toggle(name)}
                disabled={full}
                className="rounded-md px-2 py-1 text-[11px] font-medium transition-colors disabled:opacity-40"
                style={{
                  background: on ? "var(--accent)" : "var(--surface-sunk)",
                  color: on ? "var(--accent-ink)" : "var(--text-muted)",
                  border: `1px solid ${on ? "var(--accent)" : "var(--border)"}`,
                }}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          className="text-[10px] font-bold uppercase tracking-[0.14em]"
          style={{ color: "var(--text-faint)" }}
        >
          Deal size you work
        </label>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {BANDS.map((b) => {
            const on = seatBand === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => onSeatBand(b)}
                className="rounded-md px-2 py-2 text-[11px] font-semibold transition-colors"
                style={{
                  background: on ? "var(--accent)" : "var(--surface-sunk)",
                  color: on ? "var(--accent-ink)" : "var(--text-muted)",
                  border: `1px solid ${on ? "var(--accent)" : "var(--border)"}`,
                }}
              >
                {SEAT_BAND_LABEL[b]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
