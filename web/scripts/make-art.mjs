// Makes the web sizes of the 3D pictures from design/lifafa-v2/images:   npm run art
//   public/art/<width>/<name>.webp   (widths: see src/coverArt.ts)
// Needs Google Chrome (used without a window). Nothing is downloaded or uploaded.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { WIDTHS } from "../src/coverArt.ts";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const from = at("../../design/lifafa-v2/images/");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  for (const w of WIDTHS) {
    mkdirSync(at(`../public/art/${w}`), { recursive: true });
    for (const file of readdirSync(from)) {
      const original = readFileSync(from + file);
      const out = w === 1120 ? original : Buffer.from(await page.evaluate(async ([b64, width]) => {
        const blob = await (await fetch(`data:image/webp;base64,${b64}`)).blob();
        const canvas = Object.assign(document.createElement("canvas"), { width, height: width * 0.75 });
        const size = { resizeWidth: canvas.width, resizeHeight: canvas.height, resizeQuality: "high" };
        canvas.getContext("2d").drawImage(await createImageBitmap(blob, size), 0, 0);
        return canvas.toDataURL("image/webp", 0.86).split(",")[1];
      }, [original.toString("base64"), w]), "base64");
      writeFileSync(at(`../public/art/${w}/${file}`), out);
      console.log(`${w}/${file}`, `${(out.length / 1024).toFixed(1)} KB`);
    }
  }
} finally {
  await browser.close();
}
