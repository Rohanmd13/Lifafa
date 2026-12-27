import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { config } from "../config";
import { CONTRACT_URL, REPO_URL } from "./home";

describe("home page", () => {
  it("links to the contract the app really uses, on the page and in the footer", () => {
    expect(CONTRACT_URL).toBe(`${config.explorerUrl}/contract/${config.lifafaContractId}`);
    const shell = readFileSync("index.html", "utf8");
    expect(shell).toContain(`href="${CONTRACT_URL}"`);
    expect(shell).toContain(`href="${REPO_URL}"`);
  });
  it("links to Lifafa's X account in a new tab, on the page and in the footer", () => {
    for (const file of ["src/pages/home.ts", "index.html"]) {
      const html = readFileSync(file, "utf8");
      expect(html, file).toContain('<a href="https://x.com/Lifafa_app" target="_blank" rel="noopener">X</a>');
      expect(html, file).not.toContain("coming soon");
    }
  });
  it("all movement is switched off for people who prefer less of it", () => {
    const css = readFileSync("src/style.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const [still, moving] = css.split("@media (prefers-reduced-motion: no-preference)");
    expect(still).not.toMatch(/animation|transition|@keyframes|scroll-behavior/);
    expect(moving).toContain("@keyframes");
  });
  it("cards lift and the hero leans only for a real mouse", () => {
    const css = readFileSync("src/style.css", "utf8");
    const mouse = css.indexOf("@media (hover: hover) and (pointer: fine)");
    expect(mouse).toBeGreaterThan(css.indexOf("@media (prefers-reduced-motion: no-preference)"));
    for (const effect of [".lift:hover", ".btn:active", "rotateY("]) expect(css.indexOf(effect), effect).toBeGreaterThan(mouse);
  });
  it("no made-up people, chats or claims anywhere: they could be taken for real users", () => {
    const pages = ["pages/home.ts", "pages/create.ts", "pages/claim.ts", "pages/claimShell.ts", "pages/dashboard.ts", "pages/dashboardShell.ts", "success.ts"];
    const text = [...pages.map((f) => readFileSync(`src/${f}`, "utf8")), readFileSync("index.html", "utf8")].join("");
    expect(text).not.toMatch(/Asha|Dev\b|Meera|Nani|Cousins|Got mine|two taps|Claiming mine/);
  });
  it("only the approved colours: the old yellow, blue, green and marigold are gone", () => {
    const css = readFileSync("src/style.css", "utf8");
    expect(css).not.toMatch(/#ffb21a|#fff0cc|#e4e9ff|#d8f3e3|marigold|--tile-/i);
  });
});
