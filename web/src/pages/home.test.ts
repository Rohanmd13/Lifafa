import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { config } from "../config";
import { confetti, envelope, fingerprint } from "../scenes";
import { CONTRACT_URL, REPO_URL } from "./home";

describe("home page", () => {
  it("links to the contract the app really uses, on the page and in the footer", () => {
    expect(CONTRACT_URL).toBe(`${config.explorerUrl}/contract/${config.lifafaContractId}`);
    const shell = readFileSync("index.html", "utf8");
    expect(shell).toContain(`href="${CONTRACT_URL}"`);
    expect(shell).toContain(`href="${REPO_URL}"`);
  });
  it("the drawings are plain vectors: no scripts, no outside files, no broken numbers", () => {
    for (const svg of [confetti(), envelope(), fingerprint()]) {
      expect(svg).not.toMatch(/<script|<image|href=|NaN|undefined/);
    }
  });
  it("all movement is switched off for people who prefer less of it", () => {
    const css = readFileSync("src/style.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const [still, moving] = css.split("@media (prefers-reduced-motion: no-preference)");
    expect(still).not.toMatch(/animation|transition|@keyframes|scroll-behavior/);
    expect(moving).toContain("@keyframes");
  });
  it("made-up names and chat messages stay inside the hero picture, which says it is an example", () => {
    const home = readFileSync("src/pages/home.ts", "utf8");
    const picture = home.slice(home.indexOf("const hero = `"), home.indexOf("export function renderHome"));
    expect(picture).toContain('role="img" aria-label="Example picture');
    const names = /Asha|Dev\b|Meera|Nani|Cousins|Got mine|two taps|Claiming mine/;
    expect(picture).toMatch(names);
    const elsewhere = ["src/pages/create.ts", "src/pages/claim.ts", "src/pages/claimShell.ts", "src/success.ts", "index.html"].map((f) => readFileSync(f, "utf8")).join("");
    expect(home.replace(picture, "") + elsewhere).not.toMatch(names);
  });
});
