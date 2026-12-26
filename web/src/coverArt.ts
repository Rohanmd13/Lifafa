// The 3D pictures: eight festival covers, the hero and the three steps. The originals are in
// design/lifafa-v2/images; `npm run art` makes the three sizes in public/art. Transparent background:
// the panel behind them comes from style.css. Which cover a lifafa has: covers.ts.
import type { CoverId } from "./covers";

export type PictureId = CoverId | "hero" | "step-fill" | "step-share" | "step-claim";
/** Widths in public/art/<width>/. Every picture is 4:3. */
export const WIDTHS = [168, 640, 1120] as const;

/** How wide a picture is drawn, for the browser's choice of file (the claim page's file is also preloaded). */
export const CLAIM_SIZES = "(min-width: 1000px) 50vw, 100vw";

export const srcset = (id: PictureId): string => WIDTHS.slice(1).map((w) => `/art/${w}/${id}.webp ${w}w`).join(", ");

type Options = { sizes?: string; /** Below the first screen: load it only when it comes near. */ lazy?: boolean; className?: string };

/** The picture next to words that already say what it is, so screen readers skip it (alt=""). */
export function picture(id: PictureId, { sizes = "(min-width: 768px) 420px, 100vw", lazy = false, className = "cover-art" }: Options = {}): string {
  return `<img class="${className}" src="/art/640/${id}.webp" srcset="${srcset(id)}" sizes="${sizes}" width="1120" height="840" alt="" decoding="async"${lazy ? ' loading="lazy"' : ""} />`;
}

/** The small file, for list rows. */
export const thumbnail = (id: PictureId): string =>
  `<img src="/art/168/${id}.webp" width="168" height="126" alt="" loading="lazy" decoding="async" />`;
