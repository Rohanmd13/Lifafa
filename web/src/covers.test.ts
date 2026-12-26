import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { picture, thumbnail, WIDTHS } from "./coverArt";
import { coverById, coverFromAddress, COVERS } from "./covers";
import { parseRoute, shareLink } from "./router";

const from = (href: string) => coverFromAddress(new URL(href, "https://lifafa.example")).id;

describe("covers", () => {
  it("the eight approved covers, Classic first", () => {
    expect(COVERS.map((c) => c.id)).toEqual([
      "classic", "shagun", "birthday", "diwali", "rakhi", "holi", "eid", "christmas",
    ]);
  });

  it("unknown, empty or missing cover shows Classic", () => {
    for (const a of ["/l/1", "/l/1/nope", "/l/1/__proto__", "/l/1/constructor", "/l/1?cover=", "/l/1?cover=nope", "/l/1?debug=1", "/l/1?cover=<script>", "/diwali"]) {
      expect(from(a)).toBe("classic");
    }
    expect(coverById(undefined).id).toBe("classic");
  });

  it("reads the cover from the path, in any case, next to other options", () => {
    expect(from("/l/11/diwali")).toBe("diwali");
    expect(from("/l/11/Eid/?debug=1&sponsor=off#g=hi")).toBe("eid");
  });

  it("links made before the redesign (?cover=) keep working", () => {
    expect(from("/l/11?cover=diwali")).toBe("diwali");
    expect(from("/l/11?debug=1&cover=Holi&sponsor=off")).toBe("holi");
  });

  it("each cover has its own picture in every size, small enough for a phone, with its space reserved", () => {
    const limit = { 168: 6_000, 640: 30_000, 1120: 60_000 };
    for (const id of [...COVERS.map((c) => c.id), "hero", "step-fill", "step-share", "step-claim"] as const) {
      for (const w of WIDTHS) {
        const file = `public/art/${w}/${id}.webp`;
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size, file).toBeLessThan(limit[w]);
        expect(readFileSync(file).subarray(8, 12).toString(), file).toBe("WEBP");
      }
      expect(picture(id)).toMatch(/width="1120" height="840"/);
      expect(thumbnail(id)).toMatch(/width="168" height="126" alt="" loading="lazy"/);
    }
  });
});

describe("share link with a cover", () => {
  it("carries the cover, and opens the same lifafa and cover", () => {
    for (const c of COVERS) {
      const link = new URL(shareLink(11, "https://lifafa.example", c.id, "Hello"));
      expect(parseRoute(link.pathname)).toEqual({ page: "claim", lifafaId: 11n });
      expect(coverFromAddress(link).id).toBe(c.id);
    }
    expect(shareLink(11, "https://lifafa.example", "diwali")).toBe("https://lifafa.example/l/11/diwali");
  });

  it("Classic keeps the short link", () => {
    expect(shareLink(11, "https://lifafa.example", "classic")).toBe("https://lifafa.example/l/11");
  });
});
