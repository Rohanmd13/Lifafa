import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { config } from "../config";
import { celebration, heroScene } from "../scenes";
import { CONTRACT_URL, REPO_URL } from "./home";

describe("home page", () => {
  it("links to the contract the app really uses, on the page and in the footer", () => {
    expect(CONTRACT_URL).toBe(`${config.explorerUrl}/contract/${config.lifafaContractId}`);
    const shell = readFileSync("index.html", "utf8");
    expect(shell).toContain(`href="${CONTRACT_URL}"`);
    expect(shell).toContain(`href="${REPO_URL}"`);
  });
  it("the drawings are plain vectors: no scripts, no outside files, no broken numbers", () => {
    for (const svg of [heroScene(), celebration("claim"), celebration("takeback")]) {
      expect(svg).not.toMatch(/<script|<image|href=|NaN|undefined/);
    }
  });
  it("all movement is switched off for people who prefer less of it", () => {
    const css = readFileSync("src/style.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const [still, moving] = css.split("@media (prefers-reduced-motion: no-preference)");
    expect(still).not.toMatch(/animation|transition|@keyframes|scroll-behavior/);
    expect(moving).toContain("@keyframes");
  });
});
