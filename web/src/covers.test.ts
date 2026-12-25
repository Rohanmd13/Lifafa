import { describe, expect, it } from "vitest";
import { coverArt, coverById, coverFromSearch, COVERS } from "./covers";
import { parseRoute, shareLink } from "./router";

describe("covers", () => {
  it("the eight approved covers, Classic first", () => {
    expect(COVERS.map((c) => c.id)).toEqual([
      "classic", "shagun", "birthday", "diwali", "rakhi", "holi", "eid", "christmas",
    ]);
  });

  it("unknown, empty or missing cover shows Classic", () => {
    for (const s of ["", "?cover=", "?cover=nope", "?debug=1", "?cover=<script>", "?cover=__proto__", "?cover=constructor"]) {
      expect(coverFromSearch(s).id).toBe("classic");
    }
    expect(coverById(undefined).id).toBe("classic");
  });

  it("reads the cover next to other link options, in any case", () => {
    expect(coverFromSearch("?debug=1&cover=diwali&sponsor=off").id).toBe("diwali");
    expect(coverFromSearch("?cover=Eid").id).toBe("eid");
  });

  it("each cover has its own drawing: plain shapes only, no images, links, scripts or ids", () => {
    const all = COVERS.map((c) => coverArt(c.id));
    expect(new Set(all).size).toBe(COVERS.length);
    for (const svg of all) {
      expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 400 160"/);
      expect(svg).not.toMatch(/<image|<use|<script|<style|href|url\(|https?:|\sid=|\son\w+=/i);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });
});

describe("share link with a cover", () => {
  it("carries the cover, and opens the same lifafa and cover", () => {
    for (const c of COVERS) {
      const link = new URL(shareLink(11, "https://lifafa.example", c.id));
      expect(parseRoute(link.pathname)).toEqual({ page: "claim", lifafaId: 11n });
      expect(coverFromSearch(link.search).id).toBe(c.id);
    }
    expect(shareLink(11, "https://lifafa.example", "diwali")).toBe("https://lifafa.example/l/11?cover=diwali");
  });

  it("Classic keeps the short link", () => {
    expect(shareLink(11, "https://lifafa.example", "classic")).toBe("https://lifafa.example/l/11");
  });
});
