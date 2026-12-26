import { describe, expect, it } from "vitest";
import { readFileSync, statSync } from "node:fs";
import { OG_PLACEHOLDER, ogPicture, previewTags, siteOrigin } from "../linkPreview";
import { config } from "./config";
import { COVERS } from "./covers";

const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  rewrites: { source: string; destination: string; has?: { type: string; key: string; value: string }[] }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const ids = COVERS.map((c) => c.id).join("|");

describe("link previews", () => {
  it("each cover has its own title and a small 1200 × 630 PNG", () => {
    for (const c of COVERS) {
      expect(previewTags(c.id, "https://x.example")).toContain(`property="og:image" content="https://x.example/${ogPicture(c.id)}"`);
      // The first pictures (og/<cover>.png) stay: messages already sent point at them.
      for (const file of [`public/${ogPicture(c.id)}`, `public/og/${c.id}.png`]) {
        const png = readFileSync(file);
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
        expect(statSync(file).size, file).toBeLessThan(300_000); // WhatsApp skips big pictures
      }
    }
    expect(new Set(COVERS.map((c) => previewTags(c.id, ""))).size).toBe(COVERS.length);
  });

  it("the pictures point at the site the build is for", () => {
    expect(siteOrigin({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "live.example", VERCEL_URL: "x-1.example" })).toBe("https://live.example");
    expect(siteOrigin({ VERCEL_ENV: "preview", VERCEL_PROJECT_PRODUCTION_URL: "live.example", VERCEL_URL: "x-1.example" })).toBe("https://x-1.example");
    expect(siteOrigin({})).toMatch(/^https:\/\//);
  });

  it("vercel.json sends new and old links to the right page, for exactly our covers", () => {
    expect(vercel.rewrites).toEqual([
      { source: "/dashboard", destination: "/index.html" },
      { source: `/l/:id/:cover(${ids})`, destination: "/c/:cover.html" },
      { source: "/l/:id", has: [{ type: "query", key: "cover", value: `(?<cover>${ids})` }], destination: "/c/:cover.html" },
      { source: "/l/:id", destination: "/index.html" },
      { source: "/l/:id/:other", destination: "/index.html" },
    ]);
    expect(readFileSync("index.html", "utf8").split(OG_PLACEHOLDER)).toHaveLength(2);
  });
});

describe("security headers", () => {
  const all = Object.fromEntries(vercel.headers.find((h) => h.source === "/(.*)")!.headers.map((h) => [h.key, h.value]));
  const csp = Object.fromEntries(all["Content-Security-Policy"].split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

  it("only our own scripts run, and no other site can frame the page", () => {
    expect(csp["default-src"]).toEqual(["'none'"]);
    expect(csp["script-src"]).toEqual(["'self'"]);
    expect(csp["frame-ancestors"]).toEqual(["'none'"]);
    expect(csp["object-src"]).toEqual(["'none'"]);
  });

  it("the page may only talk to the testnet services it uses", () => {
    const needed = [config.rpcUrl, config.friendbotUrl, config.passkey.horizonUrl].map((u) => new URL(u).origin);
    expect(csp["connect-src"]).toEqual(["'self'", ...needed, "https://channels.openzeppelin.com"]);
  });

  it("pictures and fonts: our own, plus the wallet icons in the Connect wallet window", () => {
    expect(csp["img-src"]).toEqual(["'self'", "data:", "https://stellar.creit.tech"]);
    expect(csp["font-src"]).toEqual(["'self'", "data:"]);
  });

  it("passkeys stay allowed for our own pages", () => {
    expect(all["Permissions-Policy"]).toContain("publickey-credentials-get=(self)");
    expect(all["Permissions-Policy"]).toContain("publickey-credentials-create=(self)");
    expect(all["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(all["X-Content-Type-Options"]).toBe("nosniff");
  });
});

describe("brand files", () => {
  it("logo and icons all live in public/brand", () => {
    for (const f of ["logo.svg", "logo-stacked.svg", "logo-on-maroon.svg", "favicon.svg"]) {
      const svg = readFileSync(`public/brand/${f}`, "utf8");
      expect(svg, f).not.toMatch(/<text|font-family|<image|<script|href=/); // lettering is drawn as paths
    }
    const sizes = { "favicon-16": [16, 16], "favicon-32": [32, 32], "favicon-48": [48, 48], "apple-touch-icon": [180, 180], "icon-192": [192, 192], "icon-512": [512, 512], "x-profile": [400, 400], "x-banner": [1500, 500] };
    for (const [f, size] of Object.entries(sizes)) {
      const png = readFileSync(`public/brand/${f}.png`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], f).toEqual(size);
    }
  });
});
