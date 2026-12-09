import { defineConfig } from "vite";

// One app, one index.html. The dev server sends every unknown path
// (like /l/5) back to index.html, and src/router.ts decides what to show.
export default defineConfig({
  appType: "spa",
});
