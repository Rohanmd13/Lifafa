import { execSync } from "node:child_process";
import { defineConfig } from "vite";
import { linkPreviews } from "./linkPreview.ts";

// The commit this build was made from, shown on the ?debug=1 line so you can tell which version is live.
// On Vercel it comes from VERCEL_GIT_COMMIT_SHA; on your computer from git; otherwise "unknown".
function buildCommit(): string {
  const fromVercel = process.env.VERCEL_GIT_COMMIT_SHA;
  if (fromVercel) return fromVercel.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "unknown";
  }
}

// One app, one index.html. The dev server sends every unknown path
// (like /l/5) back to index.html, and src/router.ts decides what to show.
export default defineConfig({
  appType: "spa",
  plugins: [linkPreviews()], // WhatsApp / Telegram previews: one HTML page per cover
  define: {
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
  },
});
