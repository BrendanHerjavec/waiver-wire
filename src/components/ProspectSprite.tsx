"use client";

import { useMemo } from "react";
import { inkOn } from "@/lib/repColors";

/**
 * The prospect.
 *
 * Every lead on the board is somebody you are drafting, so every lead gets a
 * face. Fourteen by sixteen pixels of one, drawn as SVG rects — no image
 * assets, no network, nothing to 404.
 *
 * Two rules make this worth having rather than just decorative:
 *
 *   - It is derived from the company name, not from a random seed and not from
 *     the row id. The same company is the same player in every room, on every
 *     client, on every render. "The guy in the purple helmet" is a thing
 *     somebody can say out loud at pick nine and be understood.
 *   - When a rep claims the lead, the kit changes to that rep's colour. The
 *     board stops being a wall of strangers and becomes a visible roster.
 *
 * Backgrounds are transparent, which means the figure has to survive both the
 * light and the dark surface on its own. That is why no kit colour in the
 * palette below is near-white or near-black — with a backing tile you would
 * never notice, without one a silver jersey dissolves into the card.
 */

const W = 14;
const H = 16;

/**
 * Legend: H helmet · M facemask · S skin · J jersey · N number · P pants
 * L sock · B ball · O cleat. A dot is empty.
 */
const POSES: string[][] = [
  // ready
  [
    "....HHHHHH....", "...HHHHHHHH...", "...HHSSSSHH...", "...HMMMMMMH...",
    "......SS......", "..JJJJJJJJJJ..", "..JJJJNNJJJJ..", "..JJJJNNJJJJ..",
    "..SJJJJJJJJS..", "..SSPPPPPPSS..", "....PPPPPP....", "....PPPPPP....",
    "....PP..PP....", "....LL..LL....", "....LL..LL....", "...OOO..OOO...",
  ],
  // throwing
  [
    "....HHHHHH....", "...HHHHHHHH...", "...HHSSSSHH...", "...HMMMMMMH...",
    "......SS..SBB.", "..JJJJJJJJJS..", "..JJJJNNJJJ...", "..JJJJNNJJJ...",
    "..SJJJJJJJ....", "..SSPPPPPP....", "....PPPPPP....", "....PPPPPP....",
    "....PP..PP....", "....LL..LL....", "....LL..LL....", "...OOO..OOO...",
  ],
  // catching
  [
    "....HHHHHH....", "...HHHHHHHH...", "...HHSSSSHH...", "...HMMMMMMH...",
    "..S...SS...S..", "..SJJJJJJJJS..", "..JJJJNNJJJJ..", "..JJJJNNJJJJ..",
    "...JJJJJJJJ...", "....PPPPPP....", "....PPPPPP....", "....PPPPPP....",
    "....PP..PP....", "....LL..LL....", "....LL..LL....", "...OOO..OOO...",
  ],
  // running with the ball
  [
    "....HHHHHH....", "...HHHHHHHH...", "...HHSSSSHH...", "...HMMMMMMH...",
    "......SS......", "..JJJJJJJJJS..", ".BJJJJNNJJJS..", ".BBJJJNNJJJ...",
    "..SJJJJJJJ....", "..SSPPPPPP....", "....PPPPPP....", "...PPP.PPP....",
    "..LL....PP....", "..LL.....LL...", ".LL......LL...", "OOO......OOO..",
  ],
  // three-point stance
  [
    "..............", "..............", "...HHHHHH.....", "..HHHHHHHH....",
    "..HHSSSSHH....", "..HMMMMMMH....", "..JJJJJJJJJ...", ".JJJJNNJJJJJ..",
    ".JJJJNNJJJJJ..", "SJJJJJJJJPPP..", "SSPPPPPPPPP...", "..PPPPPPPP....",
    "..PP...PPP....", "..LL....LL....", "..LL....LL....", ".OOO...OOO....",
  ],
];

/**
 * Kits, deliberately mid-tone so they read on both surfaces.
 *
 * Twenty rather than a tidy dozen. Pose and skin vary too, but at thirty pixels
 * the kit colour is the whole impression — two navy prospects read as the same
 * player even when everything else about them differs, and the stock catalogue
 * is twenty-five leads.
 */
const KITS = [
  { h: "#2c4a8a", n: "#ffffff", p: "#8d94a5", l: "#d4a92e" },
  { h: "#a32836", n: "#f2e3c6", p: "#4a5060", l: "#e8d3a8" },
  { h: "#1f6b4d", n: "#f2f4f0", p: "#aeb5c2", l: "#1f6b4d" },
  { h: "#d9931f", n: "#3c4252", p: "#3c4252", l: "#d9931f" },
  { h: "#6b3fa0", n: "#f3e9c8", p: "#aeb5c2", l: "#e3c766" },
  { h: "#c1541f", n: "#2b2f3a", p: "#3a3f4b", l: "#c1541f" },
  { h: "#157a8c", n: "#ffffff", p: "#b0b7c6", l: "#157a8c" },
  { h: "#5a6274", n: "#ffffff", p: "#b0b7c6", l: "#8d94a5" },
  { h: "#7a2b4e", n: "#f0d8a8", p: "#c8b48a", l: "#7a2b4e" },
  { h: "#2f8f3e", n: "#f4f6f2", p: "#5a6274", l: "#2f8f3e" },
  { h: "#9a6b2f", n: "#f6efdf", p: "#4a5060", l: "#9a6b2f" },
  { h: "#3b4c9e", n: "#ffffff", p: "#b0b7c6", l: "#d4a92e" },
  { h: "#b03a5b", n: "#ffffff", p: "#4a5060", l: "#b03a5b" },
  { h: "#4a7c2f", n: "#f4f6f2", p: "#b0b7c6", l: "#4a7c2f" },
  { h: "#7c5cc4", n: "#ffffff", p: "#3c4252", l: "#e3c766" },
  { h: "#1b6ea8", n: "#ffffff", p: "#aeb5c2", l: "#d4a92e" },
  { h: "#8c6d1f", n: "#f6efdf", p: "#4a5060", l: "#8c6d1f" },
  { h: "#c0392b", n: "#f7e7d0", p: "#5a6274", l: "#c0392b" },
  { h: "#2a8f7a", n: "#ffffff", p: "#4a5060", l: "#2a8f7a" },
  { h: "#6e7b8f", n: "#1f2430", p: "#c8ced9", l: "#6e7b8f" },
];

const SKIN = ["#f4cba4", "#e0aa78", "#c08850", "#96603a", "#6b4126", "#4a2c1a"];

const FACEMASK = "#9aa3b2";
const BALL = "#8a5a2b";
const CLEAT = "#1a1d26";
/** Pants on a claimed sprite: neutral, so the kit is not one solid block. */
const CLAIMED_PANTS = "#8d94a5";

function hash(s: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** xorshift, so one seed gives a repeatable little run of choices. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export interface ProspectSpriteProps {
  /** Anything stable per prospect. The company name, in practice. */
  seed: string;
  /** Pixel size of one cell. 2.4 is the card headshot, 1.3 a roster row. */
  cell?: number;
  /** The claiming rep's colour. Present means drafted: the kit changes. */
  jersey?: string | null;
  /**
   * Vary size and baseline slightly per prospect so a row of cards does not
   * look stamped. Off for dense lists, where alignment matters more.
   */
  jitter?: boolean;
  className?: string;
}

export function ProspectSprite({
  seed,
  cell = 2.4,
  jersey = null,
  jitter = false,
  className,
}: ProspectSpriteProps) {
  const svg = useMemo(() => {
    const r = rng(hash(seed));
    const pose = POSES[Math.floor(r() * POSES.length)];
    const kit = KITS[Math.floor(r() * KITS.length)];
    const skin = SKIN[Math.floor(r() * SKIN.length)];
    const striped = r() < 0.45;
    const scale = jitter ? 0.88 + r() * 0.28 : 1;
    const dy = jitter ? Math.round(r() * 4 - 2) : 0;

    // Drafted: the rep's colour takes the helmet, jersey and socks, and the
    // pants stay neutral. Letting it take the pants too turns the whole figure
    // into one flat block of colour at this size.
    const claimed = Boolean(jersey);
    const body = claimed ? jersey! : kit.h;
    const number = claimed ? inkOn(jersey!) : kit.n;
    const pants = claimed ? CLAIMED_PANTS : kit.p;
    const socks = claimed ? jersey! : kit.l;

    const paint: Record<string, string> = {
      H: body, M: FACEMASK, S: skin, J: body, N: number,
      P: pants, L: socks, B: BALL, O: CLEAT,
    };

    const rects: string[] = [];
    for (let y = 0; y < H; y++) {
      const row = (pose[y] ?? "").padEnd(W, ".");
      for (let x = 0; x < W; x++) {
        const c = row[x];
        const fill =
          striped && c === "H" && (x === 6 || x === 7) && y < 4
            ? number
            : paint[c];
        if (!fill) continue;
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`);
      }
    }

    return { rects: rects.join(""), px: cell * scale, dy };
  }, [seed, cell, jersey, jitter]);

  return (
    <svg
      width={(W * svg.px).toFixed(1)}
      height={(H * svg.px).toFixed(1)}
      viewBox={`0 0 ${W} ${H}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ display: "block", marginTop: svg.dy, flexShrink: 0 }}
      dangerouslySetInnerHTML={{ __html: svg.rects }}
    />
  );
}
