// Makes every picture that comes from the logo, the icon and the covers. Run it after changing
// public/brand/logo.svg, public/brand/favicon.svg or src/coverArt.ts:   npm run brand
//   public/brand/icon-192.png, icon-512.png, apple-touch-icon.png   from favicon.svg
//   public/og/<cover>.png   1200 × 630 link-preview pictures: cover + greeting + logo
// Needs Google Chrome (used without a window). Nothing is downloaded or uploaded.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { coverArt } from "../src/coverArt.ts";
import { COVERS } from "../src/covers.ts";

const web = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const data = (p, type) => `data:${type};base64,${readFileSync(web(p)).toString("base64")}`;
const logo = data("public/brand/logo.svg", "image/svg+xml");
const icon = data("public/brand/favicon.svg", "image/svg+xml");
const font = data("node_modules/@fontsource/rozha-one/files/rozha-one-latin-400-normal.woff2", "font/woff2");

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const shoot = async (file, width, height, body) => {
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>@font-face{font-family:R;src:url(${font})}*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden;position:relative}</style>${body}`);
    await page.evaluate(async () => {
      await document.fonts.load("60px R");
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await page.screenshot({ path: web(file) });
    console.log(file, `${Math.round(statSync(web(file)).size / 1024)} KB`);
  };
  for (const [name, size] of [["icon-192", 192], ["icon-512", 512], ["apple-touch-icon", 180]]) {
    await shoot(`public/brand/${name}.png`, size, size, `<img src="${icon}" style="width:100%;height:100%;display:block">`);
  }
  for (const c of COVERS) {
    await shoot(`public/og/${c.id}.png`, 1200, 630, `
      <style>.cover-art{display:block;width:1200px;height:630px}
      .strip{position:absolute;left:0;right:0;bottom:0;height:118px;background:#fff6e5;border-top:8px solid #f5a623;display:flex;align-items:center;justify-content:space-between;padding:0 48px}
      .strip p{font:50px/1 R;color:#7a1730}.strip img{height:60px}</style>
      ${coverArt(c.id)}<div class="strip"><p></p><img src="${logo}"></div>
      <script>document.querySelector(".strip p").textContent=${JSON.stringify(c.greeting)}</script>`);
  }
} finally {
  await browser.close();
}
