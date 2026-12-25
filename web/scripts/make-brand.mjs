// Makes every picture that comes from the logo, the icon and the covers. Run it after changing
// a file in public/brand/*.svg or src/coverArt.ts:   npm run brand
//   public/brand/favicon-16/32/48.png, apple-touch-icon.png (180), icon-192.png, icon-512.png
//   public/brand/x-profile.png (400 × 400) and x-banner.png (1500 × 500) for the X account
//   public/og/<cover>.png   1200 × 630 link-preview pictures: cover + greeting + logo
// Needs Google Chrome (used without a window). Nothing is downloaded or uploaded.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { coverArt } from "../src/coverArt.ts";
import { COVERS } from "../src/covers.ts";

const web = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const text = (p) => readFileSync(web(p), "utf8");
const data = (p, type) => `data:${type};base64,${readFileSync(web(p)).toString("base64")}`;
const svg = (name) => data(`public/brand/${name}.svg`, "image/svg+xml");
const [icon, logo, onMaroon] = ["favicon", "logo", "logo-on-maroon"].map(svg);
// Phones and X cut their own corners, so those pictures use the icon with square corners.
const square = `data:image/svg+xml;base64,${Buffer.from(text("public/brand/favicon.svg").replace(/ rx="\d+"/, "")).toString("base64")}`;
const font = data("node_modules/@fontsource/rozha-one/files/rozha-one-latin-400-normal.woff2", "font/woff2");

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const shoot = async (file, width, height, body) => {
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>@font-face{font-family:R;src:url(${font})}*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden;position:relative}img,svg{display:block}</style>${body}`);
    await page.evaluate(async () => {
      await document.fonts.load("60px R");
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
  const half = (id, side) => `<div style="position:absolute;top:0;${side}:0;width:420px;height:500px;overflow:hidden"><div style="position:absolute;top:0;${side}:-266px;width:953px">${coverArt(id)}</div></div>`;
  await shoot("public/brand/x-banner.png", 1500, 500, `<body style="background:#7a1f2b">${half("diwali", "left")}${half("rakhi", "right")}
    <div style="position:absolute;inset:0 420px;background:#7a1f2b;border:solid #f5a623;border-width:0 8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px">
    <img src="${onMaroon}" style="height:130px"><p style="font:36px/1.2 R;color:#fbf3e4;text-align:center">One link. A share for everyone.</p></div>`);
  for (const c of COVERS) {
    await shoot(`public/og/${c.id}.png`, 1200, 630, `
      <style>.cover-art{width:1200px;height:630px}
      .strip{position:absolute;left:0;right:0;bottom:0;height:118px;background:#fbf3e4;border-top:8px solid #f5a623;display:flex;align-items:center;justify-content:space-between;padding:0 48px}
      .strip p{font:50px/1 R;color:#7a1f2b}.strip img{height:72px}</style>
      ${coverArt(c.id)}<div class="strip"><p></p><img src="${logo}"></div>
      <script>document.querySelector(".strip p").textContent=${JSON.stringify(c.greeting)}</script>`);
  }
} finally {
  await browser.close();
}
