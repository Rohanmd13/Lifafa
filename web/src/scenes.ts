// The landing page's illustrations: original vector drawings, like the covers (coverArt.ts).
// Movement is only CSS (style.css): elements start and end at their finished place, so with
// "reduce motion" on, or if CSS animations don't run, everything is simply shown finished.
import { around, at, circle, leaf, line, marigold, n1, oval, path, petal, rect, scatter, star, times } from "./coverArt";

const [MAROON, DEEP, ROSE, CREAM, GOLD, AMBER, TEAL] = ["#7a1f2b", "#5c131e", "#b8324a", "#fbf3e4", "#f5a623", "#d9780f", "#1c8a86"];
const svg = (w: number, h: number, cls: string, body: string, label?: string) =>
  `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${label}"` : `aria-hidden="true" focusable="false"`}>${body}</svg>`;

/** One equal share: a coin with a flower. */
export const coin = (r: number): string =>
  circle(0, r * 0.09, r, "#b8660a") + circle(0, 0, r, "#ffc23d") + circle(0, 0, r * 0.78, GOLD) + around(8, petal(r * 0.58, r * 0.16, "#fff1d2")) + circle(0, 0, r * 0.15, MAROON);

// The closed flap, over the front. Folded away (height 0) in the finished picture; the opening starts from it.
const closedFlap = `<g class="env-closed" transform="scale(1 0)">${path("M-150 6 Q-150 0 -144 0 H144 Q150 0 150 6 L10 112 Q0 119 -10 112Z", ROSE)}${at(0, 104, coin(24))}</g>`;

// ---------- the envelope ----------
// Drawn around its mouth (0, 0 = middle of the top edge); 300 wide, 190 tall. `inside` is drawn between
// the open flap and the front, so things can rise out of it.
const envelope = (inside: string): string =>
  `<g class="env-flap">${path("M-148 2 L-10 -112 Q0 -120 10 -112 L148 2Z", ROSE)}${path("M-122 0 L-7 -94 Q0 -100 7 -94 L122 0Z", "#c94860")}${at(0, -42, around(8, petal(24, 7, "#ffd873")) + circle(0, 0, 6, MAROON))}${at(-52, -16, around(4, petal(9, 3.2, "#ffd873")))}${at(52, -16, around(4, petal(9, 3.2, "#ffd873")))}</g>` +
  rect(-150, 0, 300, 190, "#8d2636", 12) + inside +
  path("M-150 12 L-8 100 Q0 105 8 100 L150 12 V178 Q150 190 138 190 H-138 Q-150 190 -150 178Z", "#fff6e2") +
  path("M-147 185 L-10 92 Q0 86 10 92 L147 185 Q144 190 138 190 H-138 Q-144 190 -147 185Z", "#f8e3b6") +
  line("M-146 184 L-10 92 Q0 86 10 92 L146 184", "#e0b872", 1.6) +
  at(0, 122, circle(0, 2, 27, "#b8660a") + coin(27)) + [-104, 104].map((x) => at(x, 158, around(4, petal(12, 4.2, ROSE)) + circle(0, 0, 2.2, GOLD))).join("") + closedFlap;

// ---------- the group: simple faces in chat-picture circles ----------
type Face = { bg: string; skin: string; hair: string; cloth: string; look: "bun" | "turban" | "short" | "long" | "beard" };
const face = ({ bg, skin, hair, cloth, look }: Face): string => {
  const back = look === "long" ? path("M-17 -8 C-19 -28 19 -28 17 -8 L18 17 H-18Z", hair) : look === "bun" ? circle(0, -25, 7, hair) + circle(0, -8, 16, hair) : "";
  const top = {
    long: path("M-14 -7 C-14 -26 14 -26 14 -7 C8 -9 2 -14 0 -18 C-2 -14 -8 -9 -14 -7Z", hair),
    bun: path("M-14 -7 C-14 -24 14 -24 14 -7 C6 -15 -6 -15 -14 -7Z", hair) + circle(0, -11, 1.7, "#c9304f"),
    short: path("M-14 -7 C-17 -26 17 -28 14 -7 C11 -14 2 -15 -4 -14 C-9 -13 -12 -11 -14 -7Z", hair),
    beard: path("M-14 -7 C-16 -25 16 -25 14 -7 C10 -15 -10 -15 -14 -7Z", hair) + path("M-13.5 -4 C-13 13 13 13 13.5 -4 C9 3 -9 3 -13.5 -4Z", hair),
    turban: path("M-17 -8 C-20 -30 20 -30 17 -8 C8 -15 -8 -15 -17 -8Z", hair) + line("M-15 -13 C-4 -24 8 -24 15 -20 M-11 -21 C-2 -27 6 -27 11 -25", "#ffd873", 1.4) + path("M-12 1 C-11 13 11 13 12 1 C7 6 -7 6 -12 1Z", "#4a2b22"),
  }[look];
  return (
    path("M20 24 L38 36 L31 12Z", CREAM) + circle(0, 0, 39, CREAM) + circle(0, 0, 34, bg) + back + rect(-5, 0, 10, 14, skin) +
    path("M-28 19 Q-22 9 0 9 Q22 9 28 19 A34 34 0 0 1 -28 19Z", cloth) + circle(0, -5, 13.5, skin) + top +
    circle(-4.6, -5, 1.5, "#33151d") + circle(4.6, -5, 1.5, "#33151d") + line("M-4.5 1 Q0 4.8 4.5 1", look === "turban" || look === "beard" ? "#fff1d2" : "#33151d", 1.6)
  );
};
const GROUP: Face[] = [
  { bg: "#f7c56b", skin: "#c98a5c", hair: "#e4dfe0", cloth: TEAL, look: "bun" },
  { bg: "#9fd3cc", skin: "#b0713f", hair: "#c9304f", cloth: "#33527e", look: "turban" },
  { bg: "#f4a9b4", skin: "#d9a273", hair: "#2b1a1f", cloth: GOLD, look: "long" },
  { bg: "#c5d99a", skin: "#a8683a", hair: "#2b1a1f", cloth: ROSE, look: "beard" },
  { bg: "#c9b6ea", skin: "#e0ae82", hair: "#5b3320", cloth: "#2f7d4f", look: "short" },
];

/** Hero: the flap opens, five equal coins rise, one lands beside each person in the group. */
export function heroScene(): string {
  const mouth = [290, 330] as const;
  const people = [[74, 262], [130, 118], [290, 62], [450, 118], [506, 262]] as const;
  const coins = people.map(([x, y], i) => {
    const [cx, cy] = [x + (i < 2 ? 40 : i === 2 ? 0 : -40), y + (i === 2 ? 58 : 34)];
    // The coin's finished place is beside the person; the animation brings it there from the envelope.
    return `<g class="coin" style="--dx:${n1(mouth[0] - cx)}px;--dy:${n1(mouth[1] + 70 - cy)}px;--i:${i}">${at(cx, cy, coin(23))}</g>`;
  });
  const paths = people.map(([x, y], i) => line(`M${mouth[0] + (i - 2) * 22} ${mouth[1] - 8} Q${n1((mouth[0] + x) / 2 + (i - 2) * 16)} ${n1((mouth[1] + y) / 2 - 10)} ${x + (i < 2 ? 40 : i === 2 ? 0 : -40)} ${y + (i === 2 ? 60 : 36)}`, "#ffd873", 2, 'stroke-dasharray="1 9" opacity="0.7"'));
  return svg(580, 560, "hero-scene",
    `<g class="env">${oval(290, 530, 190, 15, DEEP)}${at(mouth[0], mouth[1], envelope(`<g class="letter">${rect(-122, -46, 244, 160, "#fffaf0", 6)}${line("M-100 -28 H-34 M34 -28 H100", GOLD, 2)}${at(0, -28, around(8, petal(9, 2.8, ROSE)))}</g>`))}</g>` +
    `<g class="trails">${paths.join("")}</g>` +
    people.map(([x, y], i) => `<g class="person" style="--i:${i}">${at(x, y, face(GROUP[i]))}</g>`).join("") + coins.join("") +
    at(120, 510, marigold(24)) + at(82, 522, marigold(17, "#f08a10", "#ffb52e", "#ffd873")) + at(462, 510, marigold(24)) + at(500, 522, marigold(17, "#f08a10", "#ffb52e", "#ffd873")) + at(152, 524, leaf(22), 1, 62) + at(430, 524, leaf(22), 1, -62),
    "An open envelope. Five equal coins rise from it, one to each person in a group.");
}

// ---------- garland across the top of the hero ----------
const tile = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(svg(w, h, "", body))}")`;
export const garlandLoops = (): string =>
  tile(180, 60, times(19, (i) => {
    const t = i / 18;
    return at(180 * t, 4 + 144 * t * (1 - t), circle(0, 0, 7, i % 2 ? AMBER : GOLD) + around(6, circle(0, -3.6, 2.2, i % 2 ? GOLD : "#ffd873")) + circle(0, 0, 1.6, AMBER));
  }));
export const garlandStrings = (): string =>
  tile(180, 96, [0, 180].map((x) => line(`M${x} 0 V74`, "#4d8f5d", 1.4) + times(6, (i) => at(x, 9 + i * 11.5, circle(0, 0, 6, i % 3 === 2 ? CREAM : i % 2 ? GOLD : AMBER) + circle(0, 0, 2.2, i % 3 === 2 ? GOLD : "#ffd873"))) + at(x, 76, leaf(17, "#4d8f5d", "#2f7d4f"), 1, 180)).join(""));

// ---------- how it works ----------
const print = (cx: number, cy: number, s: number, color: string) =>
  at(cx, cy, [6, 12, 18, 24].map((r, i) => line(`M${n1(-r)} ${n1(8 + i * 3)} V0 A${r} ${r} 0 0 1 ${r} 0 V${n1(12 + (i % 2) * 5)}`, color, 3)).join("") + line("M0 1 V17", color, 3), s);
const small = (body = "") => rect(-52, -30, 104, 66, "#fff6e2", 7) + path("M-51 -27 Q-50 -30 -45 -30 H45 Q50 -30 51 -27 L6 8 Q0 12 -6 8Z", ROSE) + at(0, 8, coin(11)) + body;

export const stepLock = (): string =>
  svg(300, 210, "step-art",
    oval(150, 192, 96, 9, "#ecdcc0") + at(150, 118, small(), 1.55) +
    [[96, 34, 15], [150, 20, 17], [204, 34, 15]].map(([x, y, r]) => at(x, y, coin(r))).join("") + line("M96 56 V66 M150 44 V54 M204 56 V66", AMBER, 3) +
    at(226, 156, line("M-12 -10 V-20 A12 12 0 0 1 12 -20 V-10", MAROON, 6) + rect(-20, -11, 40, 33, MAROON, 7) + circle(0, 3, 4.6, GOLD) + rect(-1.8, 4, 3.6, 9, GOLD, 1.5)));

export const stepShare = (): string =>
  svg(300, 210, "step-art",
    oval(150, 196, 74, 8, "#ecdcc0") + rect(98, 6, 104, 188, "#33151d", 17) + rect(105, 14, 90, 172, CREAM, 10) + rect(105, 14, 90, 22, TEAL, 10) + rect(105, 26, 90, 10, TEAL) + circle(118, 25, 6, "#d5efec") + rect(129, 22, 40, 6, "#d5efec", 3) +
    rect(113, 46, 74, 74, "#ffffff", 9) + rect(117, 50, 66, 42, MAROON, 6) + at(150, 72, small(), 0.42) + rect(119, 98, 48, 5, "#c9a58f", 2.5) + rect(119, 108, 34, 5, "#e3cdbd", 2.5) +
    rect(113, 130, 46, 16, "#ffffff", 8) + rect(120, 136, 28, 4, "#c9a58f", 2) + rect(141, 154, 46, 16, "#cdebd8", 8) + rect(149, 160, 28, 4, "#5a9a78", 2) +
    at(50, 66, face(GROUP[0]), 0.72) + at(42, 138, face(GROUP[3]), 0.62) + at(250, 60, face(GROUP[2]), 0.72) + at(258, 134, face(GROUP[4]), 0.62));

export const stepClaim = (): string =>
  svg(300, 210, "step-art",
    oval(118, 192, 66, 8, "#ecdcc0") + rect(66, 14, 104, 176, "#33151d", 17) + rect(73, 22, 90, 160, "#fff6e2", 10) + print(118, 72, 1.15, MAROON) +
    rect(84, 128, 68, 22, MAROON, 11) + rect(98, 136.5, 40, 5, CREAM, 2.5) + rect(94, 160, 48, 5, "#d8bfa6", 2.5) +
    at(170, 52, coin(24)) + at(172, 52, times(3, (i) => line("M34 0 H42", GOLD, 4, `transform="rotate(${-32 + i * 32})"`))) +
    at(234, 150, small(), 0.72) + line("M196 118 C206 98 228 94 240 108", AMBER, 4) + path("M233 111 L248 118 L247 101Z", AMBER));

// ---------- safety icons (48 × 48) ----------
const icon = (body: string) => svg(48, 48, "icon", body);
const stroke = (d: string) => line(d, "#ffd873", 3);
export const icons = {
  rules: icon(stroke("M13 6 H31 L38 13 V42 H13Z M20 19 H31 M20 27 H31 M20 35 H26")),
  keys: icon(stroke("M24 5 L40 11 V23 C40 33 33 40 24 43 C15 40 8 33 8 23 V11Z M17 24 L22 29 L32 18")),
  fees: icon(stroke("M9 27 H16 L23 31 H31 A3 3 0 0 1 31 37 H22 M31 34 L40 29 A3 3 0 0 1 42 34 L29 42 H16 L9 39Z") + circle(28, 14, 8.5, "none", 'stroke="#ffd873" stroke-width="3"') + stroke("M28 11 V17")),
  back: icon(stroke("M8 20 A17 17 0 1 1 9 31 M7 9 V20 H18 M24 15 V25 L31 29")),
};

// ---------- about: the three parts Lifafa stands on ----------
export function aboutScene(): string {
  const label = (x: number, y: number, t: string) => `<text x="${x}" y="${y}" text-anchor="middle" class="scene-label">${t}</text>`;
  const dots = times(12, (i) => {
    const a = (Math.PI / 6) * i;
    return line(`M${n1(260 + Math.cos(a) * 176)} ${n1(196 + Math.sin(a) * 158)} L${n1(260 + Math.cos(a + (Math.PI / 6) * 5) * 176)} ${n1(196 + Math.sin(a + (Math.PI / 6) * 5) * 158)}`, "#e3c79b", 1.3);
  }) + times(12, (i) => circle(260 + Math.cos((Math.PI / 6) * i) * 176, 196 + Math.sin((Math.PI / 6) * i) * 158, i % 3 ? 6 : 10, i % 3 ? GOLD : MAROON));
  return svg(520, 410, "about-scene",
    dots + circle(260, 196, 104, "#fffdf8") + circle(260, 196, 104, "none", 'stroke="#e3c79b" stroke-width="2"') +
    at(260, 180, small(), 1.2) + label(260, 262, "Soroban contract") +
    at(76, 322, circle(0, 0, 52, TEAL) + print(0, -4, 1, "#ffffff")) + label(76, 398, "Passkey") +
    at(444, 322, circle(0, 0, 52, MAROON) + at(-13, 5, coin(19)) + at(14, -9, coin(19))) + label(444, 398, "Sponsored fees") + label(260, 20, "Stellar testnet"),
    "Lifafa's Soroban contract in the middle of the Stellar test network, with a passkey and sponsored fees.");
}

// ---------- a moment after success ----------
/** claim: the envelope opens, coins and confetti burst out. takeback: the coins fly back in. Finished look when still. */
export function celebration(kind: "claim" | "takeback"): string {
  const colors = [MAROON, GOLD, ROSE, "#ffc23d", CREAM];
  const confetti = times(30, (i) => {
    const a = -Math.PI * (0.06 + 0.88 * scatter(i, 3));
    const far = 70 + scatter(i, 4) * 92;
    const [x, y] = [180 + Math.cos(a) * far * 1.2, 128 + Math.sin(a) * far * 0.78];
    return `<g class="bit" style="--dx:${n1(180 - x)}px;--dy:${n1(128 - y)}px;--i:${i % 6}">${at(x, y, i % 4 ? rect(-4, -2.4, 8, 4.8, colors[i % 5], 1) : star(5, GOLD), 1, i * 53)}</g>`;
  });
  if (kind === "takeback") {
    // Finished: the coins sit in the envelope's mouth. They fly there from around it.
    const back = times(5, (i) => `<g class="return" style="--dx:${(i - 2) * 130}px;--dy:${-150 + Math.abs(i - 2) * 50}px;--i:${i}">${at((i - 2) * 46, 14 + Math.abs(i - 2) * -7, coin(28))}</g>`);
    return svg(360, 170, "party", at(180, 66, envelope(back), 0.5));
  }
  const spots = [[104, 62], [142, 36], [180, 28], [218, 36], [256, 62]];
  const coins = spots.map(([x, y], i) => `<g class="pop" style="--dx:${180 - x}px;--dy:${134 - y}px;--i:${i}">${at(x, y, coin(14))}</g>`).join("");
  return svg(360, 220, "party", at(180, 118, envelope(""), 0.5) + coins + confetti);
}
