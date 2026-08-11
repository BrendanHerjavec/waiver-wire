/**
 * Six jersey colours, one per draft position. Chosen to stay distinguishable
 * against both the light and the dark surface, and to survive being used as
 * a 4px stripe on a claimed card.
 */
export const REP_COLORS = [
  "#e11d48", // crimson
  "#0ea5e9", // sky
  "#f59e0b", // amber
  "#10b981", // emerald
  "#8b5cf6", // violet
  "#f43f5e", // rose
  "#14b8a6", // teal
  "#eab308", // gold
] as const;

export function colorForPosition(position: number) {
  return REP_COLORS[(position - 1) % REP_COLORS.length];
}

/** Readable ink on top of a solid jersey colour. */
export function inkOn(hex: string) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#0b0d13" : "#ffffff";
}

/** `#e11d48` -> `rgb(225 29 72 / 0.14)` for tints. */
export function tint(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
