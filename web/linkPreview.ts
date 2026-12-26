// Link previews for WhatsApp, Telegram and others. Those apps read the page's <meta> tags and never run
// JavaScript, so each cover needs its own ready-made HTML page. The build writes dist/c/<cover>.html:
// the same app, only with that cover's title, text and picture (public/og/<cover>-2.png).
// vercel.json sends /l/<id>/<cover> (and older ?cover= links) to those files. No server or edge function.
import type { Plugin } from "vite";
import { CLAIM_SIZES, srcset } from "./src/coverArt.ts";
import { COVERS, coverById, type CoverId } from "./src/covers.ts";

const LIVE_HOST = "lifafa-orcin.vercel.app";
export const OG_PLACEHOLDER = "<!--link-preview-->";

/** The site this build is for: preview pictures need a full https address. */
export function siteOrigin(env: Record<string, string | undefined>): string {
  const preview = env.VERCEL_ENV === "preview" ? env.VERCEL_BRANCH_URL || env.VERCEL_URL : undefined;
  return `https://${preview || env.VERCEL_PROJECT_PRODUCTION_URL || LIVE_HOST}`;
}

/** Chat apps keep a picture by its address: give changed pictures a new number, and keep the old files for old messages. */
export const ogPicture = (id: CoverId): string => `og/${id}-2.png`;

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function previewTags(id: CoverId, origin: string): string {
  const cover = coverById(id);
  const title = id === "classic" ? "You've got a lifafa!" : `${cover.greeting} You've got a lifafa`;
  const text = "Open the link to claim your share. Testnet only, no real money.";
  const image = `${origin}/${ogPicture(id)}`;
  const tags: [string, string, string][] = [
    ["property", "og:type", "website"],
    ["property", "og:site_name", "Lifafa"],
    ["property", "og:title", title],
    ["property", "og:description", text],
    ["property", "og:image", image],
    ["property", "og:image:type", "image/png"],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", `${cover.label} lifafa cover`],
    ["name", "twitter:card", "summary_large_image"],
  ];
  return tags.map(([kind, name, value]) => `<meta ${kind}="${name}" content="${attr(value)}" />`).join("\n    ");
}

/** The claim page's big picture is known from the address, so the browser can fetch it before the app starts. */
export const coverPreload = (id: CoverId): string =>
  `<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset(id)}" imagesizes="${CLAIM_SIZES}" fetchpriority="high" />`;

export function linkPreviews(): Plugin {
  const origin = siteOrigin(process.env);
  return {
    name: "lifafa-link-previews",
    enforce: "post",
    transformIndexHtml: { order: "pre", handler: (html, ctx) => (ctx.server ? html.replace(OG_PLACEHOLDER, previewTags("classic", origin)) : html) },
    generateBundle(_options, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset") throw new Error("link previews: index.html not found in the build");
      const html = String(index.source);
      if (!html.includes(OG_PLACEHOLDER)) throw new Error(`link previews: ${OG_PLACEHOLDER} is missing from index.html`);
      const page = (id: CoverId) => html.replace(OG_PLACEHOLDER, () => previewTags(id, origin));
      for (const c of COVERS) this.emitFile({ type: "asset", fileName: `c/${c.id}.html`, source: page(c.id).replace("</head>", () => `  ${coverPreload(c.id)}\n  </head>`) });
      index.source = page("classic");
    },
  };
}
