import { describe, expect, it } from "vitest";
import { shareBar } from "./shareBar";

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
describe("shares bar", () => {
  it("one piece per share, claimed ones filled", () => {
    expect([count(shareBar(3, 5), /<i/g), count(shareBar(3, 5), /class="on"/g)]).toEqual([5, 3]);
    expect(count(shareBar(0, 1), /class="on"/g)).toBe(0);
  });
  it("many shares: a single bar", () => {
    expect(shareBar(25, 100)).toContain("--part:25%");
    expect(count(shareBar(25, 100), /<i/g)).toBe(1);
  });
});
