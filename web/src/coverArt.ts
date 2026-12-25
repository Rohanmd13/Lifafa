// The cover illustrations: original vector scenes, drawn here in code. No image files, copied art, logos
// or outside links, and no element ids, so the same cover can appear several times on one page.
//
// Every scene is 400 × 210 (the 1200 × 630 shape link previews use), and is used three ways:
// the create page's picker, the claim page, and the link-preview pictures (scripts/make-brand.mjs).
// Keep the main subject above y = 165: the greeting covers the bottom strip in link previews.
import type { CoverId } from "./covers";

export const ART_WIDTH = 400;
export const ART_HEIGHT = 210;
const W = ART_WIDTH;
const H = ART_HEIGHT;

// ---------- drawing helpers ----------

export const n1 = (v: number) => String(Math.round(v * 10) / 10);
export const circle = (x: number, y: number, r: number, fill: string, extra = "") =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${extra}/>`;
export const oval = (x: number, y: number, rx: number, ry: number, fill: string, extra = "") =>
  `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${fill}" ${extra}/>`;
export const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0, extra = "") =>
  `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}" fill="${fill}" ${extra}/>`;
export const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const line = (d: string, stroke: string, width = 2, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
/** A scattered-looking but always identical number from 0 to 1. */
export const scatter = (i: number, k = 1) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
export const times = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
export const at = (x: number, y: number, body: string, scale = 1, turn = 0) =>
  `<g transform="translate(${n1(x)} ${n1(y)})${turn ? ` rotate(${n1(turn)})` : ""}${scale === 1 ? "" : ` scale(${scale})`}">${body}</g>`;
export const mirror = (body: string) => body + `<g transform="translate(${W} 0) scale(-1 1)">${body}</g>`;
export const around = (n: number, body: string, from = 0) => times(n, (i) => `<g transform="rotate(${n1(from + (360 / n) * i)})">${body}</g>`);
export const fade = (opacity: number, body: string) => `<g opacity="${opacity}">${body}</g>`;
const glow = (x: number, y: number, r: number, color: string) =>
  [1, 0.72, 0.48, 0.28].map((k) => circle(x, y, r * k, color, 'opacity="0.16"')).join("");
export const petal = (length: number, width: number, fill: string) =>
  path(
    `M0 0 C${n1(width)} ${n1(-length / 3)} ${n1(width)} ${n1(-length * 0.75)} 0 ${n1(-length)} C${n1(-width)} ${n1(-length * 0.75)} ${n1(-width)} ${n1(-length / 3)} 0 0Z`,
    fill,
  );
/** A full, ruffled marigold. */
export const marigold = (r: number, a = "#e8730c", b = "#f79a1c", c = "#ffc23d") =>
  around(12, circle(0, -r * 0.76, r * 0.26, a)) +
  circle(0, 0, r * 0.76, a) +
  around(10, circle(0, -r * 0.5, r * 0.22, b), 12) +
  circle(0, 0, r * 0.5, b) +
  around(7, circle(0, -r * 0.27, r * 0.17, c)) +
  circle(0, 0, r * 0.2, "#d9620a");
export const leaf = (length: number, fill = "#2f7d4f", vein = "#1f5e3a") =>
  petal(length, length * 0.24, fill) + line(`M0 ${n1(-length * 0.1)} V${n1(-length * 0.85)}`, vein, 0.8);
export const star = (r: number, fill: string, points = 5, inner = 0.42) =>
  path(
    `M${times(points * 2, (i) => {
      const a = (Math.PI / points) * i - Math.PI / 2;
      const d = i % 2 ? r * inner : r;
      return `${i ? "L" : ""}${n1(Math.cos(a) * d)} ${n1(Math.sin(a) * d)}`;
    })}Z`,
    fill,
  );
/** Small block-print flower, for backgrounds. */
const booti = (fill: string, dot: string) =>
  around(4, petal(7, 2.6, fill)) + around(4, circle(0, -8.6, 0.9, fill), 45) + circle(0, 0, 1.3, dot);
/** A repeating block print, drawn as just two shapes so it stays light. */
const print = (fill: string, dot: string, gap = 34, scale = 1) => {
  let flowers = "";
  let dots = "";
  const k = (v: number) => n1(v * scale);
  for (let row = 0; row * gap < H + gap; row++) {
    for (let col = 0; col * gap < W + gap * 2; col++) {
      const x = n1((col - (row % 2 ? 0.5 : 0)) * gap);
      const y = n1(row * gap + 4);
      const [a, b, c] = [k(2.6), k(5), k(7)];
      flowers += `M${x} ${y}q${a}-${b} 0-${c}q-${a} ${k(2)} 0 ${c}q${a} ${b} 0 ${c}q-${a}-${k(2)} 0-${c}q${b}-${a} ${c} 0q-${k(2)} ${a}-${c} 0q-${b} ${a}-${c} 0q${k(2)}-${a} ${c} 0`;
      dots += `M${x} ${y}m-${k(1.3)} 0a${k(1.3)} ${k(1.3)} 0 1 0 ${k(2.6)} 0a${k(1.3)} ${k(1.3)} 0 1 0-${k(2.6)} 0`;
    }
  }
  return path(flowers, fill) + path(dots, dot);
};
/** Marigolds strung in loops from the top edge. */
const garland = (loops: number, drop: number, r: number, top = 0) =>
  times(loops * 10 + 1, (i) => {
    const t = (i % 10) / 10;
    const tone = i % 2 ? ["#f79a1c", "#ffc23d"] : ["#e8730c", "#f79a1c"];
    return at((W / (loops * 10)) * i, top + drop * 4 * t * (1 - t), circle(0, 0, r, tone[0]) + around(6, circle(0, -r * 0.5, r * 0.3, tone[1])));
  });
/** A straight string of flowers hanging down, ending in a leaf. */
const flowerString = (count: number, r = 4) =>
  line(`M0 0 V${count * r * 1.9}`, "#2f7d4f", 1) +
  times(count, (i) => circle(0, r + i * r * 1.9, r, i % 3 === 2 ? "#fff1d2" : i % 2 ? "#ffc23d" : "#ee7f12") + circle(0, r + i * r * 1.9, r * 0.4, "#d9620a", 'opacity="0.55"')) +
  at(0, count * r * 1.9 + 1, leaf(11), 1, 180);
const flame = (size: number) =>
  petal(size, size * 0.34, "#f47b16") + at(0, -size * 0.03, petal(size * 0.72, size * 0.24, "#ffb52e")) + at(0, -size * 0.05, petal(size * 0.42, size * 0.13, "#fff0b0"));
/** A clay lamp with a flame; about 84 wide. */
const diya = (clay = "#b9502a", dark = "#8f3718") =>
  at(0, -3, flame(40)) +
  oval(0, -4, 40, 7, dark) + oval(0, -4, 33, 4.4, "#5b2210") +
  path("M-42 -5 C-37 30 -14 33 0 33 S37 30 42 -5 C24 6 -24 6 -42 -5Z", clay) +
  path("M10 32 C28 29 39 16 42 -5 C38 -1 34 1 30 2 C28 16 20 27 10 32Z", dark, 'opacity="0.5"') +
  line("M-34 10 C-16 19 16 19 34 10", "#ffc23d", 2) +
  times(7, (i) => circle(-27 + i * 9, 18 + 3.2 * (1 - ((i - 3) / 3) ** 2), 2, i % 2 ? "#fff1d2" : "#ffc23d"));

// ---------- the eight scenes ----------

function classic(): string {
  const envelope =
    rect(-88, -48, 176, 108, "#3d0a18", 8, 'opacity="0.35" transform="translate(4 7)"') +
    // The note peeking out, then the envelope.
    rect(-70, -66, 140, 60, "#fffaf0", 4) + line("M-54 -54 H54", "#f0c987", 1.5) + at(0, -57, around(8, petal(6, 1.8, "#c9304f"))) +
    rect(-88, -48, 176, 108, "#f8e3b6", 8) +
    path("M-88 54 L-8 2 Q0 -3 8 2 L88 54 Q87 60 80 60 H-80 Q-87 60 -88 54Z", "#fff1d2") +
    line("M-86 55 L-8 3 M86 55 L8 3", "#e3bf7c", 1.4) +
    path("M-86 -45 Q-84 -48 -80 -48 H80 Q84 -48 86 -45 L9 15 Q0 21 -9 15Z", "#b01f45") +
    path("M-72 -43 H72 L6 8 Q0 12 -6 8Z", "#c9304f") +
    [-46, -23, 0, 23, 46].map((x) => at(x, -33, booti("#f3b33e", "#fff1d2"), 0.8)).join("") +
    [-22, 0, 22].map((x) => at(x, -16, booti("#f3b33e", "#fff1d2"), 0.7)).join("") +
    line("M-80 48 V52 H-74 M80 48 V52 H74", "#c98a24", 1.4) +
    // The lucky coin that seals a shagun envelope.
    circle(0, 15, 21, "#c98a24") + circle(0, 13.5, 21, "#ffc23d") + circle(0, 13.5, 16.5, "#f3ab22") +
    around(24, rect(-0.5, -18.6, 1, 2.6, "#c98a24"), 0).replace(/^/, `<g transform="translate(0 13.5)">`) + "</g>" +
    at(0, 13.5, around(8, petal(13, 3.6, "#fff1d2")) + circle(0, 0, 3.4, "#b01f45"));
  const corner =
    at(30, 176, leaf(40), 1, -30) + at(52, 180, leaf(40), 1, 28) + at(12, 160, leaf(34), 1, 8) + at(80, 190, leaf(30), 1, 58) +
    at(20, 184, marigold(23)) + at(58, 192, marigold(20, "#f08a10", "#ffb52e", "#ffd873")) + at(88, 203, marigold(13));
  return print("#8d2340", "#a8324f") + glow(200, 100, 120, "#ff9d5c") + garland(4, 26, 6, -2) + mirror(corner) + at(200, 106, envelope);
}

function shagun(): string {
  const pillar =
    rect(58, 48, 20, 136, "#c98a24") + rect(61, 48, 7, 136, "#f3b33e") + rect(52, 178, 32, 10, "#f3b33e", 2) + rect(52, 44, 32, 8, "#f3b33e", 2) +
    times(7, (i) => line(`M58 ${64 + i * 18} C64 ${72 + i * 18} 72 ${72 + i * 18} 78 ${60 + i * 18}`, "#ee7f12", 5) + line(`M58 ${64 + i * 18} C64 ${72 + i * 18} 72 ${72 + i * 18} 78 ${60 + i * 18}`, "#ffc23d", 1.6));
  const canopy =
    path("M36 46 C90 40 120 -4 200 -10 C280 -4 310 40 364 46 L352 58 Q337 70 322 58 Q307 70 292 58 Q277 70 262 58 Q247 70 232 58 Q216 70 200 58 Q184 70 168 58 Q153 70 138 58 Q123 70 108 58 Q93 70 78 58 Q63 70 48 58Z", "#c9304f") +
    path("M36 46 C90 40 120 -4 200 -10 C280 -4 310 40 364 46 L360 50 C300 42 278 8 200 4 C122 8 100 42 40 50Z", "#f3b33e") +
    line("M48 58 Q63 70 78 58 Q93 70 108 58 Q123 70 138 58 Q153 70 168 58 Q184 70 200 58 Q216 70 232 58 Q247 70 262 58 Q277 70 292 58 Q307 70 322 58 Q337 70 352 58", "#ffc23d", 2.4) +
    [92, 146, 254, 308].map((x) => at(x, 44, booti("#ffd873", "#fff1d2"), 0.9)).join("") + at(200, 30, around(10, petal(13, 3.6, "#ffd873")) + circle(0, 0, 4, "#7a1730"));
  const kalash =
    at(0, -30, [-68, 68, -40, 40, -14, 14].map((a) => at(0, 0, leaf(44, a % 40 ? "#3b9160" : "#2f7d4f"), 1, a)).join("")) +
    path("M-17 -32 C-18 -58 -6 -66 0 -72 C6 -66 18 -58 17 -32Z", "#8a5427") + path("M4 -36 C10 -48 7 -60 0 -72 C8 -65 18 -56 17 -34Z", "#6b3d18") + line("M-9 -40 C-11 -50 -7 -58 -3 -63", "#b57a42", 1.6) +
    rect(-27, -36, 54, 9, "#ffd873", 4) + rect(-19, -28, 38, 8, "#c98a24") +
    path("M-20 -21 C-56 -10 -52 36 -18 44 H18 C52 36 56 -10 20 -21Z", "#eda323") +
    path("M20 -21 C56 -10 52 36 18 44 H4 C36 30 38 -4 12 -21Z", "#c98a24") +
    line("M-39 -2 C-20 6 20 6 39 -2", "#b01f45", 4) + line("M-39 22 C-20 31 20 31 38 22", "#b01f45", 2.4) +
    at(0, 14, around(8, petal(10, 3, "#b01f45")) + circle(0, 0, 2.4, "#ffd873")) +
    [-24, 24].map((x) => at(x, 12, around(5, petal(6, 2, "#b01f45")))).join("") + oval(0, 46, 26, 5, "#ffd873");
  return (
    print("#a92648", "#c23f61", 30, 0.8) + glow(200, 112, 96, "#ffb25c") +
    rect(0, 184, W, 26, "#6b1029") + rect(0, 184, W, 3, "#f3b33e") + times(21, (i) => at(i * 20, 198, around(4, petal(6, 2, "#c9304f")))) +
    [100, 122, 144, 256, 278, 300].map((x, i) => at(x, 58, flowerString([11, 8, 5, 5, 8, 11][i], 3.8))).join("") +
    mirror(pillar) + canopy + rect(150, 176, 100, 10, "#f3b33e", 3) + at(200, 128, kalash) +
    at(122, 170, diya(), 0.42) + at(278, 170, diya(), 0.42) + mirror(at(20, 190, marigold(20)) + at(48, 200, marigold(14, "#f08a10", "#ffb52e", "#ffd873")))
  );
}

function birthday(): string {
  const rays = around(18, path("M0 0 L-16 -300 L16 -300Z", "#ffe7bf"));
  const balloon = (fill: string, dark: string) =>
    line("M0 27 C-7 46 7 62 -1 88", "#8a5a63", 1.3) + oval(0, 0, 20, 25, fill) + path("M6 24 C19 18 23 -4 13 -19 C32 -4 22 26 6 24Z", dark, 'opacity="0.45"') +
    path("M-4.5 29 L0 24 L4.5 29Z", dark) + oval(-7, -10, 3.6, 7, "#ffffff", 'opacity="0.55" transform="rotate(18 -7 -10)"');
  const drip = (w: number, color: string) =>
    path(`M${-w} 0 H${w} V7 ${times(w / 6, (i) => `q-3 ${[9, 5, 11, 6][i % 4]} -6 0 q-3 -3 -6 0 `)}Z`, color);
  const tier = (w: number, y: number, h: number, body: string, shade: string, icing: string) =>
    rect(-w, y, w * 2, h, body, 5) + rect(w * 0.45, y, w * 0.55, h, shade, 5, 'opacity="0.5"') + at(0, y, drip(w, icing));
  const candle = (x: number, c: string) => at(x, -66, rect(-2.6, 0, 5.2, 19, c, 1) + line("M-2.6 6 L2.6 2 M-2.6 13 L2.6 9", "#fffaf0", 1.4) + line("M0 0 V-3", "#5b2210", 1) + at(0, -2, flame(14)));
  const cake =
    [-18, 0, 18].map((x, i) => candle(x, ["#1c8a86", "#c9304f", "#f08a10"][i])).join("") +
    tier(30, -48, 32, "#fff1d2", "#f0cf97", "#c9304f") + tier(48, -18, 34, "#f8a9b8", "#e27f95", "#fffaf0") + tier(66, 14, 38, "#fff1d2", "#f0cf97", "#7a1730") +
    times(5, (i) => at(-32 + i * 16, 6, star(4.4, "#ffc23d"))) + times(7, (i) => circle(-51 + i * 17, 38, 4, ["#1c8a86", "#f08a10", "#c9304f"][i % 3])) +
    oval(0, 54, 86, 7, "#c98a24") + oval(0, 52, 86, 6, "#ffd873");
  const flags = (n: number, y: number, sag: number, x0: number, w: number, shift: number) =>
    line(`M${x0} ${y} Q${x0 + w / 2} ${y + sag * 2} ${x0 + w} ${y}`, "#7a1730", 1.6) +
    times(n, (i) => {
      const t = (i + 0.5) / n;
      return at(x0 + w * t, y + sag * 4 * t * (1 - t), path("M-10 -1 H10 L0 19Z", ["#c9304f", "#1c8a86", "#f08a10", "#7a1730"][(i + shift) % 4]) + circle(0, 5, 2.2, "#fff1d2"), 1, (0.5 - t) * -14);
    });
  const gift = (box: string, dark: string, ribbon: string) =>
    rect(-22, -26, 44, 34, box, 2) + rect(6, -26, 16, 34, dark, 2, 'opacity="0.5"') + rect(-4, -26, 8, 34, ribbon) + rect(-25, -33, 50, 10, box, 2) + rect(-4, -33, 8, 10, ribbon) +
    at(0, -33, petal(19, 7, ribbon), 1, -52) + at(0, -33, petal(19, 7, ribbon), 1, 52) + circle(0, -34, 4, ribbon);
  return (
    at(200, 116, rays) + rect(0, 178, W, 32, "#f3a13c") + rect(0, 178, W, 3, "#c9731a") +
    times(40, (i) => at(scatter(i, 5) * W, 26 + scatter(i, 6) * 130, rect(-3.5, -1.8, 7, 3.6, ["#c9304f", "#1c8a86", "#f08a10", "#7a1730"][i % 4], 1), 1, i * 47)) +
    flags(8, -4, 15, -10, 210, 0) + flags(8, -4, 15, 200, 210, 2) +
    at(44, 84, balloon("#1c8a86", "#0f5f5c")) + at(86, 66, balloon("#c9304f", "#8d1a38")) + at(72, 108, balloon("#f08a10", "#b85f05"), 0.8) +
    at(356, 84, balloon("#c9304f", "#8d1a38")) + at(314, 66, balloon("#f08a10", "#b85f05")) + at(328, 108, balloon("#1c8a86", "#0f5f5c"), 0.8) +
    at(200, 124, cake) + at(98, 176, gift("#7a1730", "#4d0c1d", "#ffc23d")) + at(302, 176, gift("#1c8a86", "#0f5f5c", "#fff1d2")) + at(62, 180, gift("#ffd873", "#c98a24", "#c9304f"), 0.7) + at(340, 180, gift("#f8a9b8", "#e27f95", "#7a1730"), 0.7)
  );
}

function diwali(): string {
  const burst = (r: number, a: string, b: string) =>
    around(16, line(`M0 ${n1(-r * 0.3)} V${n1(-r * 0.78)}`, a, 1.6) + circle(0, -r * 0.92, 1.8, b)) +
    around(16, line(`M0 ${n1(-r * 0.2)} V${n1(-r * 0.48)}`, b, 1.2) + circle(0, -r * 0.58, 1.1, a), 11) + circle(0, 0, 2.4, "#fff0b0");
  const arch = (w: number, h: number, fill: string) => path(`M${-w} 0 V${-h * 0.55} C${-w} ${-h * 0.8} ${-w * 0.3} ${-h * 0.85} 0 ${-h} C${w * 0.3} ${-h * 0.85} ${w} ${-h * 0.8} ${w} ${-h * 0.55} V0Z`, fill);
  const dome = (r: number, fill: string) =>
    path(`M${-r} 0 C${-r * 1.2} ${-r * 0.9} ${-r * 0.35} ${-r} 0 ${-r * 1.5} C${r * 0.35} ${-r} ${r * 1.2} ${-r * 0.9} ${r} 0Z`, fill) + line(`M0 ${-r * 1.5} V${-r * 1.9}`, "#ffc23d", 1.2) + circle(0, -r * 1.95, 1.4, "#ffc23d");
  const haveli = (body: string) =>
    rect(0, 84, 112, 100, body) + rect(-6, 78, 124, 7, "#7d2c66") + times(12, (i) => at(-2 + i * 10.6, 78, arch(4, 8, "#7d2c66"))) +
    rect(18, 54, 40, 26, body) + at(38, 54, dome(18, "#7d2c66")) + rect(14, 51, 48, 4, "#7d2c66") + [26, 38, 50].map((x) => at(x, 78, arch(4.4, 17, "#ffc23d"))).join("") +
    [16, 44, 72, 98].map((x) => at(x, 120, arch(8.5, 26, "#ffb52e") + arch(5.5, 20, "#fff0b0"))).join("") +
    [16, 44, 72, 98].map((x) => at(x, 162, arch(8.5, 28, "#f08a10") + arch(5.5, 21, "#ffd873"))).join("") + rect(0, 128, 112, 3, "#7d2c66") +
    times(8, (i) => at(78 + i * 5.6 - 6, 77, circle(0, -3, 1.5, "#ffd873"))) ;
  const kandil =
    line("M0 -60 V-26", "#ffc23d", 1.2) + star(26, "#c9304f", 8, 0.66) + star(20, "#f08a10", 8, 0.66) + star(12, "#fff0b0", 8, 0.6) +
    [-10, -3.5, 3.5, 10].map((x, i) => line(`M${x} 19 V${38 + (i % 2) * 6}`, i % 2 ? "#ffc23d" : "#f8a9b8", 2)).join("");
  const rangoli = around(24, petal(74, 8, "#c9304f")) + around(24, petal(58, 7, "#f08a10"), 7.5) + around(16, petal(44, 7, "#ffd873")) + around(12, petal(30, 6, "#1c8a86")) + circle(0, 0, 12, "#fff1d2");
  return (
    rect(0, 70, W, 140, "#43185c") + rect(0, 112, W, 98, "#5c2063", 0, 'opacity="0.8"') +
    times(46, (i) => circle(scatter(i, 7) * W, scatter(i, 8) * 96, 0.7 + (i % 3) * 0.35, "#ffe9c4")) +
    at(136, 34, burst(30, "#f8a9b8", "#ff6f91")) + at(264, 34, burst(30, "#8fe3dc", "#43c6bd")) + at(200, 30, burst(24, "#ffd873", "#ffb52e")) +
    mirror(haveli("#521a55")) + mirror(at(128, 82, kandil, 0.62)) +
    rect(0, 176, W, 34, "#2a0d3a") + `<g transform="translate(200 196) scale(1.5 0.34)">${rangoli}</g>` +
    glow(200, 118, 74, "#ffb52e") + at(200, 146, diya(), 1.12) +
    mirror(at(88, 176, diya(), 0.46) + at(128, 186, diya(), 0.42) + at(46, 188, diya(), 0.5) + at(10, 178, diya(), 0.4))
  );
}

function rakhi(): string {
  const wave = (dy: number) => `M-5 ${84 + dy} C50 ${56 + dy} 96 ${116 + dy} 200 ${90 + dy} S350 ${116 + dy} 405 ${84 + dy}`;
  const bead = (x: number, y: number, r: number, fill: string) => circle(x, y, r + 2.6, "#c98a24") + circle(x, y, r + 1.4, "#ffd873") + circle(x, y, r, fill) + circle(x - r * 0.3, y - r * 0.35, r * 0.28, "#ffffff", 'opacity="0.7"');
  const medal =
    around(28, line("M0 -56 V-70", "#c9304f", 3.4) + line("M0 -56 V-66", "#f8a9b8", 1)) +
    circle(0, 0, 60, "#c98a24") + circle(0, -1, 58, "#ffd873") + around(24, circle(0, -52, 4.2, "#b01f45") + circle(-1, -53, 1.2, "#f8a9b8")) +
    circle(0, 0, 45, "#7a1730") + around(16, petal(42, 7.6, "#ee7f12")) + around(16, petal(36, 5, "#ffc23d"), 11) + around(12, petal(28, 6, "#c9304f")) + around(12, petal(21, 3.6, "#f8a9b8")) +
    around(12, circle(0, -31, 1.7, "#fffaf0")) + circle(0, 0, 11, "#c98a24") + circle(0, 0, 9, "#1c8a86") + around(8, petal(8, 2, "#8fe3dc"));
  const paisley = (fill: string, inner: string) =>
    path("M-1 22 C-17 21 -21 4 -11 -7 C-3 -15 10 -14 9 -28 C19 -16 20 0 15 11 C12 18 6 22 -1 22Z", fill) +
    path("M-1 17 C-12 16 -15 5 -8 -3 C-2 -9 8 -10 11 -18 C15 -8 15 2 11 9 C8 14 4 17 -1 17Z", inner) +
    at(0, 6, around(6, petal(7.5, 2.4, fill)) + circle(0, 0, 1.8, inner)) + [[9, -8], [10.5, -2], [9.5, 4]].map(([x, y]) => circle(x, y, 1.1, fill)).join("");
  const laddoo = (r: number) => circle(0, 0, r, "#e8890f") + circle(-r * 0.2, -r * 0.2, r * 0.76, "#f7a92c") + times(7, (i) => circle(Math.cos(i * 2.3) * r * 0.55, Math.sin(i * 2.3) * r * 0.55, r * 0.1, i % 2 ? "#ffd873" : "#b85f05"));
  const plate = (body: string) => oval(0, 8, 58, 13, "#8f5a10") + oval(0, 5, 58, 13, "#ffc23d") + oval(0, 4, 48, 9.5, "#e39a1a") + body;
  const sweets = plate([[-22, -4], [0, -5], [22, -4], [-11, -20], [11, -20], [0, -34]].map(([x, y]) => at(x, y, laddoo(12))).join(""));
  const puja = plate(at(-20, -4, diya("#c98a24", "#8f5a10"), 0.5) + oval(20, -1, 17, 6, "#8f5a10") + path("M4 -2 C10 -18 30 -18 36 -2Z", "#c9304f") + oval(20, 0, 17, 4, "#ffd873", 'opacity="0.35"') + times(9, (i) => at(-2 + (i % 3) * 5, 5 + Math.floor(i / 3) * 2, oval(0, 0, 2, 0.9, "#fffaf0"), 1, i * 40)));
  return (
    print("#1a7f7a", "#2b9a94", 30, 0.85) + mirror(at(44, 34, paisley("#f3b33e", "#0f6b66"), 1.1, -14) + at(108, 26, paisley("#ee7f12", "#0f6b66"), 0.7, 20)) + glow(200, 88, 110, "#9ff0e4") +
    line(wave(-6), "#8d1a38", 5) + line(wave(0), "#c9304f", 5) + line(wave(6), "#f3b33e", 5) + line(wave(3), "#fff1d2", 1, 'stroke-dasharray="3 5"') +
    [[112, 93], [94, 90], [76, 86]].map(([x, y], i) => bead(x, y, 7 - i, ["#c9304f", "#fffaf0", "#1c8a86"][i]) + bead(W - x, y + [-5, 0, 6][i], 7 - i, ["#c9304f", "#fffaf0", "#1c8a86"][i])).join("") +
    at(200, 86, medal) + rect(0, 184, W, 26, "#0a4a47") + rect(0, 184, W, 2.5, "#f3b33e") + at(72, 172, sweets) + at(328, 172, puja) +
    mirror(at(150, 192, marigold(12)) + at(172, 199, marigold(9, "#f08a10", "#ffb52e", "#ffd873")) + at(6, 196, marigold(15)))
  );
}

function holi(): string {
  // Thrown powder: a soft burst with dust flying out of it.
  const cloud = (dark: string, mid: string, light: string, seed: number) => {
    const ring = (n: number, far: number, size: number, fill: string, opacity: number, k: number) =>
      fade(opacity, times(n, (i) => {
        const a = (Math.PI * 2 * i) / n + scatter(i, seed + k) * 0.5;
        const d = far * (0.75 + scatter(i, seed + k + 1) * 0.5);
        return circle(Math.cos(a) * d * 1.15, Math.sin(a) * d * 0.85, size * (0.65 + scatter(i, seed + k + 2) * 0.7), fill);
      }));
    const streaks = times(18, (i) => {
      const reach = 46 + scatter(i, seed + 9) * 26;
      return at(0, 0, path(`M-3 -22 L0 ${n1(-reach)} L3 -22Z`, mid, 'opacity="0.55"') + circle(0, -reach - 5, 1 + scatter(i, seed + 4) * 1.8, i % 3 ? mid : dark), 1, i * 20 + scatter(i, seed + 3) * 12);
    });
    return (
      streaks + ring(12, 34, 15, light, 0.35, 10) + ring(11, 25, 15, mid, 0.5, 20) + circle(0, 0, 27, mid) + ring(9, 19, 11, mid, 1, 30) +
      ring(7, 12, 9, light, 0.28, 40) + times(22, (i) => circle((scatter(i, seed + 50) - 0.5) * 74, (scatter(i, seed + 51) - 0.5) * 58, 0.7 + scatter(i, seed + 52) * 1.3, i % 2 ? "#fffaf0" : dark, 'opacity="0.75"'))
    );
  };
  const thali = (dark: string, mid: string, light: string) =>
    oval(0, 6, 42, 10, "#8f5a10") + oval(0, 3, 42, 10, "#ffc23d") + oval(0, 2, 34, 7, "#c98a24") +
    path("M-32 2 C-22 -8 -12 -32 0 -36 C12 -32 22 -8 32 2 C16 9 -16 9 -32 2Z", mid) + path("M2 -35 C13 -30 22 -8 32 2 C24 6 14 7 6 7 C14 -6 10 -24 2 -35Z", dark, 'opacity="0.4"') + path("M-22 0 C-14 -10 -8 -24 -2 -30 C-4 -18 -10 -4 -22 0Z", light, 'opacity="0.8"');
  const pichkari =
    rect(-9, -58, 18, 70, "#c98a24", 4) + rect(-9, -58, 7, 70, "#ffd873", 3) + [-46, -20, 4].map((y) => rect(-10.5, y, 21, 5, "#8f5a10", 2)).join("") +
    path("M-7 -58 L-2.5 -76 H2.5 L7 -58Z", "#ffc23d") + rect(-2, 12, 4, 26, "#8f5a10") + rect(-14, 36, 28, 7, "#7a1730", 3);
  const spray = times(26, (i) => {
    const d = 18 + i * 4.1;
    const a = ((i * 37) % 44) - 22;
    return at(0, 0, at(0, -d, oval(0, 0, 1.6 + (i % 3) * 0.8, 3.4 + (i % 4), i % 4 ? "#1fa3d6" : "#8fdcf5")), 1, a * (0.4 + i / 40));
  });
  return (
    print("#fbe4b8", "#f6d294", 34, 0.9) +
    at(66, 56, cloud("#a80f56", "#e8307f", "#ff8fbb", 1), 1.1) + at(338, 58, cloud("#1d7a3e", "#36ab5c", "#93e0a6", 101), 1.08) +
    at(160, 40, cloud("#c97800", "#ffb21f", "#ffe08a", 201), 0.86) + at(250, 44, cloud("#4c2a96", "#7a4fd0", "#bda2f2", 301), 0.86) + at(204, 90, cloud("#b8460a", "#f2701d", "#ffb27d", 401), 0.8) +
    at(70, 158, pichkari, 1, 48) + at(131, 103, spray, 1, 48) +
    rect(0, 186, W, 24, "#7a1730") + rect(0, 186, W, 2.5, "#ffc23d") + times(21, (i) => at(i * 20, 200, around(4, petal(5.5, 2, "#a8324f")))) +
    at(170, 180, thali("#a80f56", "#e8307f", "#ff8fbb")) + at(256, 180, thali("#c97800", "#ffb21f", "#ffe08a")) + at(342, 180, thali("#1d7a3e", "#36ab5c", "#93e0a6"))
  );
}

function eid(): string {
  const khatam = (r: number, fill: string, inner: string) => rect(-r, -r, r * 2, r * 2, fill) + at(0, 0, rect(-r, -r, r * 2, r * 2, fill), 1, 45) + circle(0, 0, r * 0.62, inner);
  const tiles = times(8, (row) => times(14, (col) => at(col * 32 - (row % 2 ? 16 : 0), row * 32 - 2, khatam(5.4, "#17695c", "#0e4a45") + around(4, line("M0 -8 V-14", "#17695c", 1.2), 45))));
  const ogee = (w: number, top: number, base: number) => `M${200 - w} ${base} V${top + 74} C${200 - w} ${top + 34} ${200 - w * 0.36} ${top + 30} 200 ${top} C${200 + w * 0.36} ${top + 30} ${200 + w} ${top + 34} ${200 + w} ${top + 74} V${base}Z`;
  const dome = (r: number, fill: string) => path(`M${-r} 0 C${-r * 1.28} ${-r * 0.9} ${-r * 0.36} ${-r * 1.05} 0 ${-r * 1.62} C${r * 0.36} ${-r * 1.05} ${r * 1.28} ${-r * 0.9} ${r} 0Z`, fill) + line(`M0 ${-r * 1.6} V${-r * 1.95}`, "#ffd873", 1.2) + circle(0, -r * 2, 1.4, "#ffd873");
  const lit = (x: number, y: number, s = 1) => at(x, y, path("M-4 0 V-8 C-4 -11 -1.5 -12 0 -15 C1.5 -12 4 -11 4 -8 V0Z", "#ffd873"), s);
  const minaret = rect(-6, -80, 12, 80, "#0c3d44") + rect(-9, -56, 18, 4, "#17695c") + rect(-9, -80, 18, 4, "#17695c") + lit(0, -62, 0.6) + lit(0, -30, 0.6) + at(0, -80, dome(7.5, "#17695c"));
  const mosque = at(-58, 0, minaret) + at(58, 0, minaret) + rect(-46, -34, 92, 34, "#0c3d44") + at(0, -34, dome(24, "#17695c")) + at(-33, -34, dome(11, "#17695c")) + at(33, -34, dome(11, "#17695c")) + rect(-48, -37, 96, 4, "#1f8271") + [-34, -17, 17, 34].map((x) => lit(x, -8)).join("") + lit(0, 0, 1.7);
  const lantern = (drop: number) =>
    line(`M0 ${-drop} V-34`, "#f3b33e", 1.4) + glow(0, 0, 40, "#ffd873") + circle(0, -34, 3, "none", 'stroke="#f3b33e" stroke-width="1.6"') + path("M-14 -18 C-12 -28 -4 -28 0 -32 C4 -28 12 -28 14 -18Z", "#f3b33e") + rect(-16, -19, 32, 4, "#c98a24", 1) +
    path("M-14 -15 H14 L18 4 L10 20 H-10 L-18 4Z", "#c98a24") + path("M-11 -12 H-3 V17 H-8 L-14 4Z M11 -12 H3 V17 H8 L14 4Z", "#fff0b0") + path("M-2 -12 H2 V17 H-2Z", "#ffc23d") + at(0, 9, flame(15)) + rect(-12, 19, 24, 4, "#f3b33e", 1) + line("M0 23 V31", "#c9304f", 3) + circle(0, 24, 2.4, "#ffd873");
  return (
    tiles + path(ogee(116, -8, 190), "#c98a24") + path(ogee(112, -3, 190), "#ffd873") + path(ogee(107, 3, 190), "#123a5c") +
    path("M93 118 C140 96 260 96 307 118 V190 H93Z", "#1c5570") + path("M93 146 C150 128 250 128 307 146 V190 H93Z", "#2a7280") +
    glow(192, 62, 62, "#fff0b0") + path("M196 22 A34 34 0 1 0 219 78 A28 28 0 1 1 196 22Z", "#ffe9a8") + at(219, 48, star(9, "#ffe9a8")) +
    [[128, 88], [150, 60], [262, 70], [276, 96], [246, 40], [166, 98]].map(([x, y], i) => at(x, y, star(3 + (i % 2), "#ffe9c4", 4, 0.34))).join("") + at(200, 178, mosque) +
    rect(0, 178, W, 32, "#0a3330") + rect(0, 178, W, 2.5, "#f3b33e") + times(14, (i) => at(8 + i * 30, 196, khatam(5, "#17695c", "#0a3330"))) +
    mirror(at(50, 92, lantern(96)) + at(16, 50, lantern(60), 0.62))
  );
}

function christmas(): string {
  const tree =
    rect(-8, 34, 16, 40, "#6b3d18") + rect(2, 34, 6, 40, "#4f2b0f") +
    [[-68, 26, 18], [-46, 38, 34], [-18, 50, 50]].map(([y, w, h], i) => path(`M0 ${y - 12} C${w * 0.3} ${y + h * 0.4} ${w * 0.7} ${y + h * 0.75} ${w} ${y + h} Q${w * 0.75} ${y + h + 7} ${w * 0.5} ${y + h} T0 ${y + h + 2} T${-w * 0.5} ${y + h} T${-w} ${y + h} C${-w * 0.7} ${y + h * 0.75} ${-w * 0.3} ${y + h * 0.4} 0 ${y - 12}Z`, ["#3aa566", "#2c8f55", "#1f7544"][i])).join("") +
    line("M-15 -48 Q2 -38 17 -47 M-26 -14 Q2 2 28 -13 M-40 20 Q2 40 42 20", "#ffd873", 2.2) +
    [[-8, -34], [11, -28], [-17, 0], [3, 8], [20, 2], [-32, 36], [-8, 42], [16, 40], [34, 32]].map(([x, y], i) => circle(x, y, 4.4, ["#c9304f", "#ffc23d", "#8fd3f5"][i % 3]) + circle(x - 1.3, y - 1.5, 1.3, "#ffffff", 'opacity="0.8"')).join("") +
    glow(0, -84, 22, "#ffd873") + at(0, -84, star(12, "#ffc23d")) + at(0, -84, star(6, "#fff0b0"));
  const house = (wall: string, dark: string) =>
    rect(-34, -40, 68, 40, wall) + rect(12, -40, 22, 40, dark, 0, 'opacity="0.45"') + rect(16, -78, 12, 22, "#7a3a22") + rect(14, -81, 16, 5, "#f4faff", 2) +
    path("M-44 -36 L0 -74 L44 -36Z", "#7a1730") + path("M-46 -34 L0 -76 L46 -34 Q41 -28 36 -35 Q30 -29 25 -40 Q14 -42 0 -60 Q-14 -42 -25 -40 Q-30 -29 -36 -35 Q-41 -28 -46 -34Z", "#f4faff") +
    rect(-26, -29, 15, 15, "#ffd873", 1) + rect(13, -29, 15, 15, "#ffd873", 1) + line("M-18.5 -29 V-14 M-26 -21.5 H-11 M20.5 -29 V-14 M13 -21.5 H28", "#7a3a22", 1.4) + path("M-7 0 V-19 Q0 -27 7 -19 V0Z", "#5b2210") + at(0, -13, around(8, circle(0, -4, 1.7, "#2c8f55")) + circle(0, 4, 1.5, "#c9304f"));
  const gift = (box: string, ribbon: string) =>
    rect(-16, -22, 32, 24, box, 2) + rect(-3, -22, 6, 24, ribbon) + rect(-18, -28, 36, 8, box, 2) + rect(-3, -28, 6, 8, ribbon) + at(0, -28, petal(15, 5, ribbon), 1, -52) + at(0, -28, petal(15, 5, ribbon), 1, 52);
  const flake = around(6, line("M0 0 V-9 M0 -5 L-3 -8 M0 -5 L3 -8", "#ffffff", 1.2));
  const lights = times(4, (k) => line(`M${k * 100} 2 Q${k * 100 + 50} 40 ${k * 100 + 100} 2`, "#0b1f36", 1.6) + times(7, (i) => {
    const t = (i + 0.5) / 7;
    const c = ["#ff5a76", "#ffc23d", "#5fd08a", "#6fc3f5"][(i + k) % 4];
    return at(k * 100 + 100 * t, 2 + 76 * t * (1 - t), circle(0, 5, 7, c, 'opacity="0.25"') + rect(-1.5, 0, 3, 3, "#0b1f36") + oval(0, 6, 2.7, 4, c));
  }));
  const pine = path("M0 -40 L13 -16 H7 L18 6 H-18 L-7 -16 H-13Z", "#1d5a55") + path("M0 -40 L6 -28 Q0 -24 -6 -28Z M-13 -16 L-6 -20 Q0 -14 7 -20 L13 -16 Q0 -8 -13 -16Z", "#dcecf7") + rect(-2, 6, 4, 6, "#0b1f36");
  return (
    rect(0, 84, W, 126, "#1d4468") + glow(334, 48, 40, "#dcecf7") + circle(334, 48, 17, "#f4faff") + circle(328, 44, 3, "#dcecf7") + circle(339, 53, 4, "#dcecf7") +
    path("M0 130 C60 104 120 122 190 112 S330 100 400 126 V210 H0Z", "#6f9dbf") + [20, 52, 128, 268, 300, 384].map((x, i) => at(x, 118 + (i % 2) * 5, pine, 0.8 + (i % 3) * 0.14)).join("") +
    path("M0 152 C70 130 150 160 210 148 S340 134 400 154 V210 H0Z", "#c4dcec") + at(84, 158, house("#c9731a", "#8f4a0c"), 1.05) + at(322, 158, house("#b8432f", "#7d2718"), 1.05) +
    path("M0 172 C70 156 140 178 210 170 S340 160 400 174 V210 H0Z", "#f4faff") + oval(200, 180, 62, 7, "#c4dcec") + at(200, 106, tree) +
    at(148, 180, gift("#c9304f", "#ffd873")) + at(252, 181, gift("#1c8a86", "#fff1d2")) + at(276, 184, gift("#ffc23d", "#7a1730"), 0.7) + lights +
    [[40, 62], [142, 58], [262, 74], [372, 86], [20, 96]].map(([x, y], i) => at(x, y, flake, 0.7 + (i % 3) * 0.2)).join("") +
    times(70, (i) => circle(scatter(i) * W, 22 + scatter(i, 2) * 165, 0.7 + scatter(i, 3) * 1.4, "#ffffff", 'opacity="0.9"'))
  );
}

const ART: Record<CoverId, { background: string; draw: () => string }> = {
  classic: { background: "#7a1730", draw: classic },
  shagun: { background: "#971c3d", draw: shagun },
  birthday: { background: "#ffd79a", draw: birthday },
  diwali: { background: "#2a1145", draw: diwali },
  rakhi: { background: "#0f6b66", draw: rakhi },
  holi: { background: "#fff1d2", draw: holi },
  eid: { background: "#0e4a45", draw: eid },
  christmas: { background: "#14304f", draw: christmas },
};

/** The cover's picture as inline SVG (decoration only, so hidden from screen readers). */
export function coverArt(id: CoverId): string {
  const { background, draw } = ART[id];
  return (
    `<svg class="cover-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
    `<rect width="${W}" height="${H}" fill="${background}"/>${draw()}</svg>`
  );
}
