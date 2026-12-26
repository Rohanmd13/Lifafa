// The sender's short greeting. It lives only in the part of the link after "#" (…/l/11/diwali#g=Happy%20Diwali):
// browsers never send that part to any server, so it is not stored or logged by Lifafa, Vercel or the chain.
// Anyone can edit a link, so a greeting is untrusted text: always clean it here, always show it with
// textContent (never innerHTML), and always say it comes from the link.

export const GREETING_MAX = 60; // characters as people count them (an emoji is one)
const CODE_POINTS_MAX = 240; // stops one "character" from hiding hundreds of stacked accents

/** Characters as people see them: "👨‍👩‍👧" and "हि" count as one each. */
function characters(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/** Without line breaks, control characters or invisible direction tricks; single spaces; not yet shortened. */
function tidy(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\s+/gu, " ")
    // Control, unassigned/private and broken characters, plus invisible formatting ones. Kept: the two
    // joiners (U+200C, U+200D) that Hindi and emoji need, and the flag-tag characters.
    .replace(/[\p{Cc}\p{Co}\p{Cs}\p{Cn}\uFFFD]/gu, "")
    .replace(/(?![\u200C\u200D\u{E0020}-\u{E007F}])\p{Cf}/gu, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

export function greetingLength(text: string): number {
  return characters(tidy(text)).length;
}

/** Safe, trimmed, at most GREETING_MAX characters. "" when there is nothing to show. */
export function cleanGreeting(text: string | null | undefined): string {
  if (!text) return "";
  let out = "";
  let points = 0;
  for (const c of characters(tidy(text.slice(0, 4000))).slice(0, GREETING_MAX)) {
    points += Array.from(c).length;
    if (points > CODE_POINTS_MAX) break;
    out += c;
  }
  // Nothing visible left (e.g. only joiners)? Then there is no greeting.
  return /[^\s\p{Cf}\p{M}]/u.test(out) ? out.trim() : "";
}

/** "#g=…" for a share link, or "". Also escapes ! ' ( ) * . ~ because chat apps drop some of them at a link's end. */
export function greetingHash(text: string): string {
  const clean = cleanGreeting(text);
  if (!clean) return "";
  return `#g=${encodeURIComponent(clean).replace(/[!'()*.~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}

/** The greeting in a page address's "#…" part, cleaned; "" when missing or broken. Never throws. */
export function greetingFromHash(hash: string): string {
  return cleanGreeting(new URLSearchParams(hash.replace(/^#/, "")).get("g"));
}
