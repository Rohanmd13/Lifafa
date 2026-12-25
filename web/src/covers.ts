// Festival covers for a lifafa. The sender picks one on the create page; it travels in the share link
// (/l/11?cover=diwali) and the claim page shows it. Only decoration: nothing about it is stored in the
// contract or in a database. An unknown or missing cover shows Classic.
// All art is original, drawn here as flat SVG shapes: no image files, logos or outside links. Shapes
// use no ids, so the same cover can appear more than once on a page.

export const COVERS = [
  { id: "classic", label: "Classic", greeting: "You've got a lifafa!" },
  { id: "shagun", label: "Shagun (wedding)", greeting: "Shagun, with love and blessings" },
  { id: "birthday", label: "Birthday", greeting: "Happy birthday!" },
  { id: "diwali", label: "Diwali", greeting: "Happy Diwali!" },
  { id: "rakhi", label: "Rakhi", greeting: "Happy Raksha Bandhan!" },
  { id: "holi", label: "Holi", greeting: "Happy Holi!" },
  { id: "eid", label: "Eid", greeting: "Eid Mubarak!" },
  { id: "christmas", label: "Christmas", greeting: "Merry Christmas!" },
] as const;

export type Cover = (typeof COVERS)[number];
export type CoverId = Cover["id"];
export const DEFAULT_COVER: CoverId = "classic";

/** The cover with this id; anything unknown or missing is Classic. */
export function coverById(id: string | null | undefined): Cover {
  return COVERS.find((c) => c.id === id) ?? COVERS[0];
}

/** The cover named in a page address, e.g. "?cover=diwali&debug=1". */
export function coverFromSearch(search: string): Cover {
  return coverById(new URLSearchParams(search).get("cover")?.trim().toLowerCase());
}

// ---------- drawing helpers ----------

const W = 400;
const H = 160;
const circle = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d: string, stroke: string, width = 2) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const times = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join("");
const at = (x: number, y: number, body: string, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
/** `n` copies of a shape turned around (0,0). */
const around = (n: number, body: string) => times(n, (i) => `<g transform="rotate(${(360 / n) * i})">${body}</g>`);
const petal = (length: number, width: number, fill: string) =>
  path(`M0 0 C${width} ${-length / 3} ${width} ${-length * 0.75} 0 ${-length} C${-width} ${-length * 0.75} ${-width} ${-length / 3} 0 0Z`, fill);
const flower = (r: number, outer: string, inner: string, centre: string) =>
  around(12, petal(r, r * 0.22, outer)) + around(8, petal(r * 0.65, r * 0.18, inner)) + circle(0, 0, r * 0.2, centre);
const star = (r: number, fill: string) =>
  path(
    `M${times(10, (i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const d = i % 2 ? r * 0.42 : r;
      return `${i ? "L" : ""}${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`;
    })}Z`,
    fill,
  );
/** A string of round flowers hanging in loops from the top edge. */
const garland = (colors: string[], loops: number, drop: number, r: number) => {
  const n = loops * 10;
  return times(n + 1, (i) => {
    const t = (i % 10) / 10;
    return circle((W / n) * i, 4 + drop * 4 * t * (1 - t), r, colors[i % colors.length]);
  });
};

// ---------- the eight covers ----------

function classic(): string {
  const corner = around(4, petal(34, 9, "#d9534a")) + circle(0, 0, 5, "#f3c969");
  return (
    at(40, 34, corner) + at(360, 34, corner) + at(40, 130, corner) + at(360, 130, corner) +
    `<rect x="118" y="32" width="164" height="100" rx="8" fill="#c8372d" stroke="#f3c969" stroke-width="3"/>` +
    path("M120 36 L200 94 L280 36Z", "#d9534a", 'stroke="#f3c969" stroke-width="3" stroke-linejoin="round"') +
    at(200, 90, circle(0, 0, 20, "#f3c969") + around(8, petal(15, 4, "#b3261e")) + circle(0, 0, 3, "#f3c969"))
  );
}

function shagun(): string {
  const leaf = petal(46, 11, "#4f8a3c");
  const kalash =
    `<g transform="translate(0 -26)">${[-62, -32, 0, 32, 62].map((a) => `<g transform="rotate(${a})">${leaf}</g>`).join("")}</g>` +
    path("M-17 -26 C-17 -52 17 -52 17 -26Z", "#8a5a33") +
    `<rect x="-24" y="-30" width="48" height="9" rx="4" fill="#ffd976"/>` +
    path("M-18 -21 C-52 -8 -46 36 -16 40 L16 40 C46 36 52 -8 18 -21Z", "#e9b13b") +
    line("M-38 6 H38", "#8f1d3f", 4) + at(0, 18, around(8, petal(11, 3, "#8f1d3f"))) +
    `<rect x="-20" y="40" width="40" height="6" rx="3" fill="#ffd976"/>`;
  const mandala = around(16, petal(44, 7, "#a83257")) + flower(28, "#f0b94a", "#ffd976", "#8f1d3f");
  return garland(["#f28c28", "#ffc53d"], 5, 26, 6.5) + at(200, 104, kalash) + at(72, 98, mandala) + at(328, 98, mandala);
}

function birthday(): string {
  const balloon = (fill: string) =>
    line("M0 24 C-6 44 6 58 0 78", "#8a7aa8", 1.5) + `<ellipse rx="17" ry="21" fill="${fill}"/>` +
    path("M-4 25 L0 19 L4 25Z", fill) + `<ellipse cx="-6" cy="-8" rx="3.5" ry="6" fill="#ffffff" opacity="0.5"/>`;
  const candle = (x: number, fill: string) =>
    `<rect x="${x - 3}" y="-50" width="6" height="20" fill="${fill}"/>` + `<g transform="translate(${x} -51)">${petal(14, 5, "#ffb020")}</g>`;
  const cake =
    candle(-18, "#4aa8d8") + candle(0, "#f2649a") + candle(18, "#58b368") +
    `<rect x="-36" y="-30" width="72" height="32" rx="5" fill="#ffd3e2"/>` +
    path("M-36 -26 h72 v8 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0Z", "#f2649a") +
    `<rect x="-54" y="2" width="108" height="38" rx="5" fill="#fff4dc"/>` +
    times(7, (i) => circle(-45 + i * 15, 21, 4, ["#4aa8d8", "#f2649a", "#ffb020"][i % 3])) +
    `<rect x="-66" y="40" width="132" height="5" rx="2.5" fill="#8a7aa8"/>`;
  const confetti = times(30, (i) => {
    const x = (i * 73) % W;
    const y = (i * 41) % 130;
    return `<rect x="${x}" y="${y}" width="8" height="4" rx="1" transform="rotate(${i * 47} ${x} ${y})" fill="${["#f2649a", "#4aa8d8", "#ffb020", "#58b368"][i % 4]}"/>`;
  });
  return (
    confetti + at(58, 50, balloon("#f2649a")) + at(96, 70, balloon("#4aa8d8")) + at(342, 50, balloon("#ffb020")) +
    at(304, 70, balloon("#58b368")) + at(200, 104, cake)
  );
}

function diwali(): string {
  const diya =
    `<g transform="translate(0 -4)">${petal(44, 14, "#ff9d2e")}${petal(28, 8, "#ffe28a")}</g>` +
    path("M-42 -6 C-34 32 34 32 42 -6 C20 4 -20 4 -42 -6Z", "#c4562b") +
    line("M-34 8 C-16 20 16 20 34 8", "#f3c969", 3) + times(5, (i) => circle(-20 + i * 10, 17 - Math.abs(i - 2) * 1.5, 2, "#ffe28a"));
  const burst = (color: string) =>
    around(12, line("M0 -10 V-26", color, 2.5) + circle(0, -32, 2.2, color)) + circle(0, 0, 3, color);
  const dots = times(26, (i) => circle((i * 61 + 15) % W, (i * 29 + 8) % 100, 1.3, "#e8d9ff"));
  return (
    dots + at(70, 48, burst("#ff7eb6")) + at(330, 48, burst("#6fd3ff")) + at(200, 28, burst("#ffd35c"), 0.65) +
    circle(200, 94, 36, "#4a2a80") + at(200, 116, diya) + at(96, 128, diya, 0.65) + at(304, 128, diya, 0.65) +
    at(26, 138, diya, 0.42) + at(374, 138, diya, 0.42)
  );
}

function rakhi(): string {
  const wave = (dy: number) => `M-5 ${80 + dy} C60 ${50 + dy} 110 ${110 + dy} 200 ${80 + dy} S340 ${50 + dy} 405 ${80 + dy}`;
  const bead = (x: number, y: number, fill: string) => circle(x, y, 8, "#f3c969") + circle(x, y, 5, fill);
  const medal =
    circle(0, 0, 54, "#f3c969") + around(20, circle(0, -50, 5, "#c2185b")) + circle(0, 0, 43, "#fff6e0") +
    flower(40, "#e8483f", "#ff9d2e", "#ffd35c") + around(8, circle(0, -20, 2.4, "#ffffff"));
  const sprig = around(6, petal(16, 5, "#8ed1c6")) + circle(0, 0, 3, "#ffffff");
  return (
    at(60, 28, sprig) + at(340, 28, sprig) + at(60, 134, sprig) + at(340, 134, sprig) + at(120, 24, sprig, 0.6) + at(280, 136, sprig, 0.6) +
    line(wave(-4), "#e8483f", 5) + line(wave(4), "#f3c969", 5) +
    bead(122, 82, "#c2185b") + bead(102, 78, "#fff6e0") + bead(278, 58, "#c2185b") + bead(298, 56, "#fff6e0") + at(200, 80, medal)
  );
}

function holi(): string {
  // A splash: a blob with drops thrown out around it (lengths vary, but are always the same).
  const splash = (fill: string, r: number) =>
    circle(0, 0, r, fill) +
    times(11, (i) => {
      const far = r * (1.15 + ((i * 7) % 5) * 0.12);
      return `<g transform="rotate(${i * 33})">${path(`M${-r * 0.22} ${-r * 0.8} L0 ${-far} L${r * 0.22} ${-r * 0.8}Z`, fill)}${circle(0, -far, r * 0.12, fill)}${circle(0, -far - r * 0.35, r * 0.07, fill)}</g>`;
    });
  const bowl = (powder: string) =>
    path("M-34 0 C-24 -34 24 -34 34 0Z", powder) + path("M-38 0 H38 C34 30 -34 30 -38 0Z", "#b9743c") + line("M-32 8 C-16 14 16 14 32 8", "#f3c969", 2.5);
  return (
    `<g opacity="0.9">${at(64, 48, splash("#ff4f9a", 30))}${at(152, 40, splash("#ffc22e", 24))}${at(248, 44, splash("#2fb5e8", 28))}${at(338, 46, splash("#57c257", 30))}${at(200, 86, splash("#8b5bd6", 22))}</g>` +
    at(96, 126, bowl("#ff4f9a")) + at(200, 128, bowl("#ffc22e")) + at(304, 126, bowl("#2fb5e8"))
  );
}

function eid(): string {
  const dome = (r: number) =>
    path(`M${-r} 0 C${-r * 1.15} ${-r * 0.8} ${-r * 0.3} ${-r * 0.95} 0 ${-r * 1.5} C${r * 0.3} ${-r * 0.95} ${r * 1.15} ${-r * 0.8} ${r} 0Z`, "#0a3f35");
  const tower = `<rect x="-6" y="-76" width="12" height="76" fill="#0a3f35"/><rect x="-9" y="-58" width="18" height="4" fill="#0a3f35"/><g transform="translate(0 -76)">${dome(8)}</g>`;
  const lantern = (drop: number) =>
    line(`M0 ${-drop} V-22`, "#f3c969", 1.5) + path("M-9 -12 L0 -24 L9 -12Z", "#f3c969") +
    path("M-9 -12 H9 L14 6 L8 20 H-8 L-14 6Z", "#f3c969") + path("M-6 -8 H6 L10 5 L5 16 H-5 L-10 5Z", "#fff1b8") +
    line("M0 -8 V16", "#f3c969", 1.5) + `<rect x="-10" y="20" width="20" height="4" rx="2" fill="#f3c969"/>`;
  return (
    path("M214 18 A42 42 0 1 0 238 88 A34 34 0 1 1 214 18Z", "#ffe08a") + at(234, 48, star(12, "#ffe08a")) +
    [[120, 30], [146, 66], [282, 26], [262, 84], [168, 18]].map(([x, y]) => at(x, y, star(4, "#ffe9b0"))).join("") +
    at(48, 60, lantern(60)) + at(92, 40, lantern(40), 0.8) + at(352, 60, lantern(60)) + at(308, 40, lantern(40), 0.8) +
    `<rect x="0" y="146" width="400" height="14" fill="#0a3f35"/>` + at(200, 146, dome(30)) + at(146, 146, dome(18)) + at(254, 146, dome(18)) +
    at(112, 146, tower, 0.8) + at(288, 146, tower, 0.8)
  );
}

function christmas(): string {
  const tree = (baubles: boolean) =>
    `<rect x="-6" y="38" width="12" height="16" fill="#7a4a2b"/>` +
    path("M0 -58 L26 -20 H-26Z", "#2f9e5b") + path("M0 -36 L36 12 H-36Z", "#28894e") + path("M0 -10 L46 40 H-46Z", "#217542") +
    (baubles
      ? [[-10, -26], [12, -6], [-18, 6], [4, 14], [-28, 32], [26, 30], [-2, 34]]
          .map(([x, y], i) => circle(x, y, 4.5, ["#e8483f", "#ffd35c", "#6fd3ff"][i % 3])).join("") + at(0, -62, star(12, "#ffd35c"))
      : "");
  const gift = (box: string, ribbon: string) =>
    `<rect x="-18" y="-24" width="36" height="28" rx="2" fill="${box}"/><rect x="-3.5" y="-24" width="7" height="28" fill="${ribbon}"/>` +
    `<rect x="-21" y="-30" width="42" height="9" rx="2" fill="${box}"/><rect x="-3.5" y="-30" width="7" height="9" fill="${ribbon}"/>` +
    at(0, -30, `<g transform="rotate(-50)">${petal(17, 6, ribbon)}</g><g transform="rotate(50)">${petal(17, 6, ribbon)}</g>`);
  const flake = around(6, line("M0 0 V-10 M0 -6 L-3 -9 M0 -6 L3 -9", "#ffffff", 1.4));
  return (
    times(34, (i) => circle((i * 67 + 11) % W, (i * 37 + 6) % 128, 1 + (i % 3) * 0.6, "#ffffff")) +
    at(140, 38, flake) + at(262, 34, flake) + at(30, 34, flake, 0.8) + at(372, 40, flake, 0.8) +
    path("M0 134 C80 112 150 142 220 128 S350 116 400 132 V160 H0Z", "#eaf4fb") +
    at(74, 88, tree(false), 0.8) + at(330, 88, tree(false), 0.8) + at(200, 84, tree(true)) +
    at(144, 142, gift("#e8483f", "#ffd35c")) + at(258, 142, gift("#6fb7e8", "#ffffff"))
  );
}

const ART: Record<CoverId, { background: string; draw: () => string }> = {
  classic: { background: "#b3261e", draw: classic },
  shagun: { background: "#8f1d3f", draw: shagun },
  birthday: { background: "#efe6ff", draw: birthday },
  diwali: { background: "#2d1656", draw: diwali },
  rakhi: { background: "#1c8a7b", draw: rakhi },
  holi: { background: "#fff7e8", draw: holi },
  eid: { background: "#146152", draw: eid },
  christmas: { background: "#17375e", draw: christmas },
};

/** The cover's picture as inline SVG (decoration only, so hidden from screen readers). */
export function coverArt(id: CoverId): string {
  const { background, draw } = ART[id];
  return (
    `<svg class="cover-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
    `<rect width="${W}" height="${H}" fill="${background}"/>${draw()}</svg>`
  );
}
