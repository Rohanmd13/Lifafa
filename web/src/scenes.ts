// Small drawings used outside the covers: the fingerprint, and the envelope shown after success.
// Movement is only CSS (style.css) and always ends on what is drawn here, so nothing is missing without it.
const svg = (w: number, h: number, cls: string, body: string) =>
  `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${body}</svg>`;

export const fingerprint = (): string =>
  svg(48, 48, "fingerprint",
    `<g fill="none" stroke="#FFB21A" stroke-width="2.6" stroke-linecap="round"><path d="M10 18 C13 11 18 8 24 8 C32 8 38 14 38 23 C38 28 37.5 32 36.5 36"/><path d="M9 27 C9 25 9 24 9.3 22.5"/><path d="M11.5 34 C14 31 15 28 15 24 C15 18.5 19 15 24 15 C29 15 32 19 32 24 C32 30 31 35 29 40"/><path d="M17 39 C20 35 21.5 30 21.5 25 C21.5 23 22.5 22 24 22 C25.5 22 26.2 23.2 26.2 25 C26.2 31 25 36 22.5 41"/></g>`);

/** An open envelope with a ticked letter. */
export const envelope = (): string =>
  svg(260, 240, "won-envelope",
    `<path d="M20 104 L130 20 L240 104 Z" fill="#5C131E"/><g class="won-letter"><rect x="46" y="38" width="168" height="130" rx="18" fill="#FFFFFF"/><path d="M96 88 L120 111 L166 65" fill="none" stroke="#0E7C4A" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M20 104 L130 180 L240 104 V210 Q240 228 222 228 H38 Q20 228 20 210 Z" fill="#7A1F2B"/><path d="M26 222 L130 140 L234 222 Q230 228 222 228 H38 Q30 228 26 222 Z" fill="#912A38"/>`);

// x, y, colour, turn (undefined = a dot). Positions from the approved design.
const CONFETTI: [number, number, string, number?][] = [
  [51, 90, "#7A1F2B", -32], [331, 72, "#7A1F2B", 38], [346, 232, "#7A1F2B"], [39, 292, "#7A1F2B", 64],
  [92, 42, "#FFFFFF"], [349, 358, "#FFFFFF", -24], [30, 196, "#FFFFFF"],
  [263, 40, "#2B1B6B", -58], [52, 372, "#2B1B6B"], [353, 152, "#2B1B6B", 16],
];
export const confetti = (): string =>
  svg(390, 420, "won-confetti", CONFETTI.map(([x, y, fill, turn], i) =>
    `<g class="bit" style="--dx:${195 - x}px;--dy:${210 - y}px;--i:${i}">${turn === undefined ? `<circle cx="${x}" cy="${y}" r="9" fill="${fill}"/>` : `<rect x="${x - 13}" y="${y - 6}" width="26" height="12" rx="6" fill="${fill}" transform="rotate(${turn} ${x} ${y})"/>`}</g>`).join(""));
