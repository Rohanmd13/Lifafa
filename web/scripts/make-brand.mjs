// Makes every picture that comes from the logo, the icon and the covers. Run it after changing
// a file in public/brand/*.svg or design/lifafa-v2/images:   npm run art, then npm run brand
//   public/brand/favicon-16/32/48.png, apple-touch-icon.png (180), icon-192.png, icon-512.png
//   public/brand/x-profile.png (400 × 400) and x-banner.png (1500 × 500) for the X account
//   public/og/<cover>.png   1200 × 630 link-preview pictures: cover + greeting + logo
// Needs Google Chrome (used without a window). Nothing is downloaded or uploaded.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { COVERS } from "../src/covers.ts";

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
  for (const c of COVERS) {
    await shoot(`public/og/${c.id}.png`, 1200, 630, `<body style="background:#fff">
      <img src="${logo}" style="position:absolute;left:56px;top:60px;height:76px">
      <p style="position:absolute;left:56px;bottom:60px;width:430px;${text800};color:#1b0d10;text-wrap:balance"></p>
      <div style="position:absolute;right:36px;top:36px;width:640px;height:558px;border-radius:48px;background:#f7f5f4">${art(c.id, "width:616px;left:12px;top:48px")}</div>
      <script>document.querySelector("p").textContent=${JSON.stringify(c.greeting)}</script>`);
  }
} finally {
  await browser.close();
}
