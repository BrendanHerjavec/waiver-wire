import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

const base = {
  width: 14,
  height: 14,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Known: a filled tick. */
export function IconKnown(p: P) {
  return (
    <svg {...base} {...p}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M5.3 8.2 7.2 10.1 10.8 6.2" />
    </svg>
  );
}

/** Unknown: a question mark. */
export function IconUnknown(p: P) {
  return (
    <svg {...base} {...p}>
      <circle cx="8" cy="8" r="6.2" strokeDasharray="2.2 2" />
      <path d="M6.4 6.3a1.7 1.7 0 0 1 3.2.7c0 1.1-1.6 1.3-1.6 2.4" />
      <path d="M8 11.8h.01" strokeWidth="2" />
    </svg>
  );
}

export function IconSeats(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M10.6 13.4v-1.2a2.4 2.4 0 0 0-2.4-2.4H4.6a2.4 2.4 0 0 0-2.4 2.4v1.2" />
      <circle cx="6.4" cy="5" r="2.3" />
      <path d="M13.8 13.4v-1.2a2.4 2.4 0 0 0-1.8-2.3M10.6 2.9a2.4 2.4 0 0 1 0 4.5" />
    </svg>
  );
}

export function IconPin(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M13 6.9c0 3.6-5 8.3-5 8.3S3 10.5 3 6.9a5 5 0 0 1 10 0Z" />
      <circle cx="8" cy="6.8" r="1.8" />
    </svg>
  );
}

export function IconClock(p: P) {
  return (
    <svg {...base} {...p}>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M8 4.6V8l2.3 1.4" />
    </svg>
  );
}

export function IconBot(p: P) {
  return (
    <svg {...base} {...p}>
      <rect x="2.8" y="5.4" width="10.4" height="8" rx="2.2" />
      <path d="M8 5.4V3.1M5.9 9.1h.01M10.1 9.1h.01" strokeWidth="2" />
      <path d="M1.6 9.2h1.2M13.2 9.2h1.2" />
    </svg>
  );
}

export function IconSpeaker(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M3 6.2h2.3L8.6 3.4v9.2L5.3 9.8H3z" />
      <path d="M11 6a3 3 0 0 1 0 4" />
      <path d="M12.9 4.2a5.6 5.6 0 0 1 0 7.6" />
    </svg>
  );
}

export function IconMuted(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M3 6.2h2.3L8.6 3.4v9.2L5.3 9.8H3z" />
      <path d="m11 6.4 3.2 3.2M14.2 6.4 11 9.6" />
    </svg>
  );
}
