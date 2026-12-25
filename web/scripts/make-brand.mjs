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
  const tile = (id, css) => `<div style="position:absolute;width:380px;height:270px;border-radius:32px;overflow:hidden;box-shadow:0 22px 50px #1b0d1066;${css}">${coverArt(id)}</div>`;
  await shoot("public/brand/x-banner.png", 1500, 500, `<body style="background:#7a1f2b">
    <svg viewBox="0 0 1500 500" style="position:absolute;inset:0"><path d="M0 0H1500L750 290Z" fill="#912A38"/><path d="M0 500L750 290L1500 500Z" fill="#6A1924"/></svg>
    ${tile("rakhi", "right:-60px;top:-70px;transform:rotate(8deg)")}${tile("holi", "right:-90px;bottom:-60px;transform:rotate(-7deg)")}${tile("diwali", "right:240px;top:120px;transform:rotate(-4deg)")}
    <div style="position:absolute;left:330px;top:120px;width:520px"><img src="${onMaroon}" style="height:96px"><p style="${text800};color:#fff;margin-top:36px">One link. A share for everyone.</p></div>`);
  for (const c of COVERS) {
    await shoot(`public/og/${c.id}.png`, 1200, 630, `<body style="background:#fff">
      <style>.cover-art{width:100%;height:100%}</style>
      <img src="${logo}" style="position:absolute;left:56px;top:60px;height:76px">
      <p style="position:absolute;left:56px;bottom:60px;width:430px;${text800};color:#1b0d10;text-wrap:balance"></p>
      <div style="position:absolute;right:36px;top:36px;width:640px;height:558px;border-radius:48px;overflow:hidden">${coverArt(c.id)}</div>
      <script>document.querySelector("p").textContent=${JSON.stringify(c.greeting)}</script>`);
  }
} finally {
  await browser.close();
}
