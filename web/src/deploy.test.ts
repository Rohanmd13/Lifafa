// Offline deploy guard, run in every Vercel build (npm run check:testnet) together with config.test.ts.
// Fails the deploy if the app's source points at mainnet or hard-codes a local address.
import { describe, expect, it } from "vitest";

// Every app source file (tests excluded), read as text by Vite.
const files = import.meta.glob(["./**/*.ts", "!./**/*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const MAINNET_MARKERS = [
  "Public Global Stellar Network", // mainnet network passphrase
  "horizon.stellar.org", // mainnet Horizon
  "mainnet.sorobanrpc.com",
  "soroban-rpc.mainnet",
  "explorer/public", // stellar.expert mainnet
];

describe("deploy guard", () => {
  it("reads the app source", () => {
    expect(Object.keys(files)).toContain("./config.ts");
    expect(Object.keys(files).length).toBeGreaterThan(10);
  });

  it("no mainnet endpoints or passphrase anywhere in the app", () => {
    for (const [file, text] of Object.entries(files)) {
      for (const marker of MAINNET_MARKERS) {
        expect(text.includes(marker), `${file} mentions ${marker}`).toBe(false);
      }
    }
  });

  it("no hard-coded localhost: share links come from the live site's address", () => {
    for (const [file, text] of Object.entries(files)) {
      expect(/localhost|127\.0\.0\.1/.test(text), `${file} hard-codes a local address`).toBe(false);
    }
  });
});
