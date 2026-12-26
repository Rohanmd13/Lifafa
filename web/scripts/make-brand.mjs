// Makes every picture that comes from the logo, the icon and the covers. Run it after changing
// a file in public/brand/*.svg or design/lifafa-v2/images:   npm run art, then npm run brand
//   public/brand/favicon-16/32/48.png, apple-touch-icon.png (180), icon-192.png, icon-512.png
//   public/brand/x-profile.png (400 × 400) and x-banner.png (1500 × 500) for the X account
//   public/og/<cover>-2.png   1200 × 630 link-preview pictures: small logo above a large 3D object. WhatsApp often shows
//                             only the middle square, so everything stays inside the middle 630 × 630. No words:
//                             the title next to the picture has the greeting. (og/<cover>.png are the first ones, kept.)
// Needs Google Chrome (used without a window). Nothing is downloaded or uploaded.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { COVERS } from "../src/covers.ts";
import { ogPicture } from "../linkPreview.ts";

const web = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const text = (p) => readFileSync(web(p), "utf8");
const data = (p, type) => `data:${type};base64,${readFileSync(web(p)).toString("base64")}`;
const svg = (name) => data(`public/brand/${name}.svg`, "image/svg+xml");
const [icon, logo] = ["favicon", "logo"].map(svg);
const art = (id, css) => `<img src="${data(`public/art/1120/${id}.webp`, "image/webp")}" style="position:absolute;${css}">`;
// Phones and X cut their own corners, so those pictures use the icon with square corners.
const square = `data:image/svg+xml;base64,${Buffer.from(text("public/brand/favicon.svg").replace(/ rx="\d+"/, "")).toString("base64")}`;
const font = data("node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2", "font/woff2");

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const shoot = async (file, width, height, body) => {
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>@font-face{font-family:J;font-weight:200 800;src:url(${font})}*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden;position:relative}img,svg{display:block}</style>${body}`);
    await page.evaluate(async () => {
      await document.fonts.load("800 60px J");
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await page.screenshot({ path: web(file), omitBackground: true });
    console.log(file, `${Math.round(statSync(web(file)).size / 1024)} KB`);
  };
  const full = (src) => `<img src="${src}" style="width:100%;height:100%">`;
  for (const s of [16, 32, 48]) await shoot(`public/brand/favicon-${s}.png`, s, s, full(icon));
  for (const [name, s] of [["apple-touch-icon", 180], ["icon-192", 192], ["icon-512", 512], ["x-profile", 400]]) {
    await shoot(`public/brand/${name}.png`, s, s, full(square));
  }
  const text800 = "font:800 60px/1.05 J;letter-spacing:-.04em;word-spacing:.08em";
  await shoot("public/brand/x-banner.png", 1500, 500, `<body style="background:#f7f5f4">
    ${art("hero", "width:640px;right:40px;top:4px")}
    <div style="position:absolute;left:330px;top:96px;width:520px"><img src="${logo}" style="height:92px"><p style="${text800};color:#1b0d10;margin-top:36px">One link. A share for everyone.</p></div>`);
  // Where the object itself is in its picture (without the soft shadow), so it can be sized and centred.
  const objectBox = (src) => page.evaluate(async (src) => {
    const img = Object.assign(new Image(), { src });
    await img.decode();
    const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    let [l, t, r, b] = [c.width, c.height, 0, 0];
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 200) continue;
      const [x, y] = [((i - 3) / 4) % c.width, Math.floor((i - 3) / 4 / c.width)];
      [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x), Math.max(b, y)];
    }
    return { l, t, w: r - l, h: b - t, full: c.width };
  }, src);
  const room = { w: 560, h: 440, x: 600, y: 350 }; // the biggest the object may be, and its middle
  for (const c of COVERS) {
    const o = await objectBox(data(`public/art/1120/${c.id}.webp`, "image/webp"));
    // The rakhi's long thread would make it tiny: only its flower has to fit in the middle square.
    const k = Math.min(room.w / o.w, room.h / o.h) * (c.id === "rakhi" ? 1.4 : 1);
    await shoot(`public/${ogPicture(c.id)}`, 1200, 630, `<body style="background:#f7f5f4">
      ${art(c.id, `width:${o.full * k}px;left:${room.x - (o.l + o.w / 2) * k}px;top:${room.y - (o.t + o.h / 2) * k}px`)}
      <img src="${logo}" style="position:absolute;left:50%;top:36px;height:52px;transform:translateX(-50%)">`);
  }
} finally {
  await browser.close();
}
