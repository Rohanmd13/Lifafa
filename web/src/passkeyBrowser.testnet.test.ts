// OPT-IN live browser test that WRITES to Stellar TESTNET: real Chrome, real WebAuthn, real wallet deploy.
// Instead of a fingerprint it uses Chrome's VIRTUAL AUTHENTICATOR (the same one as DevTools → WebAuthn).
// Needs Google Chrome installed. Skipped unless LIFAFA_LIVE_WRITE=1. Run it in PowerShell with:
//   $env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/passkeyBrowser.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
// To ALSO do a real claim, add an open lifafa with a share left (each run uses ONE share):
//   $env:LIFAFA_LIVE_WRITE = "1"; $env:LIFAFA_ID = "4"; npx vitest run src/passkeyBrowser.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE, Env:LIFAFA_ID
//
// It starts the app on http://localhost:5199 and checks: cancel → create → reload → reconnect →
// [real claim + "already claimed", if LIFAFA_ID] → ALL browser data cleared → "Use my fingerprint
// wallet" finds the same wallet again from the passkey (step 5) → reload keeps it.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getUsdcBalance } from "./usdc";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const live = env?.LIFAFA_LIVE_WRITE === "1";
const lifafaId = env?.LIFAFA_ID;
const PORT = 5199;
const BASE = `http://localhost:${PORT}`;

describe.skipIf(!live)("passkey box in real Chrome with a virtual authenticator (writes)", () => {
  // Loaded only when the test runs, so normal `npm test` never needs Chrome.
  let server: { close(): Promise<void> } | undefined;
  let browser: import("playwright-core").Browser | undefined;

  beforeAll(async () => {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { port: PORT, strictPort: true }, logLevel: "error" });
    await vite.listen();
    server = vite;
    const { chromium } = await import("playwright-core");
    browser = await chromium.launch({ channel: "chrome", headless: true });
  }, 60_000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("cancel, create, reload, reconnect, [claim, already-claimed], recover after data cleared", async () => {
    if (lifafaId !== undefined && !/^\d+$/.test(lifafaId)) throw new Error("LIFAFA_ID must be a lifafa number.");
    const page = await browser!.newPage();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: false, // first: the "fingerprint" fails, like pressing Cancel
        automaticPresenceSimulation: true,
      },
    });

    const box = page.locator("#pk-test");
    const mountBox = async () => {
      await page.goto(`${BASE}/`);
      // Plain text, so it runs in the page exactly as written (Vite serves /src/passkeyCard.ts).
      await page.evaluate(`(async () => {
        const el = document.createElement("section");
        el.className = "card";
        el.id = "pk-test";
        document.querySelector("main").appendChild(el);
        (await import("/src/passkeyCard.ts")).mountPasskeyCard(el);
      })()`);
      await box.locator("button, .done, .warning").first().waitFor({ timeout: 30_000 });
    };
    const text = async () => (await box.innerText()).replace(/\s+/g, " ");
    const click = (name: string) => box.getByRole("button", { name }).click();

    // 1. Fingerprint fails / cancelled → friendly message, nothing made.
    await mountBox();
    await click("I'm new: make a wallet");
    await box.locator(".warning:not([hidden])").waitFor({ timeout: 90_000 });
    expect(await text()).toContain("cancelled");

    // 2. Create → wallet deployed on testnet (fee payer pays).
    await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: true });
    await click("I'm new: make a wallet");
    await box.locator(".done").waitFor({ timeout: 120_000 });
    const href = await box.locator("a").getAttribute("href");
    const contractId = href!.split("/contract/")[1];
    expect(contractId).toMatch(/^C[A-Z2-7]{55}$/);
    const { credentials } = await cdp.send("WebAuthn.getCredentials", { authenticatorId });
    expect(credentials).toHaveLength(1); // one passkey, tied to this site

    // Only public data in this browser's storage; the passkey's private key is not there.
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(stored).toContain(contractId);
    expect(stored).not.toContain(credentials[0].privateKey);

    // 3. Reload → reopens silently.
    await mountBox();
    expect(await text()).toContain("Your Lifafa wallet");

    // 4. Saved login gone, record kept → "I already have a Lifafa wallet" reopens the same wallet.
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("session")).forEach((k) => localStorage.removeItem(k)));
    await mountBox();
    await click("I already have a Lifafa wallet");
    await box.locator(".done").waitFor({ timeout: 60_000 });
    expect(await box.locator("a").getAttribute("href")).toBe(href);

    let claimTx: string | null = null;
    if (lifafaId) {
      // 5. REAL CLAIM on the real claim page: tap "Claim my share", the authenticator signs, 1 share arrives.
      await page.goto(`${BASE}/l/${lifafaId}`);
      const pk = page.locator("#passkey-body");
      await pk.getByRole("button", { name: "Claim my share" }).waitFor({ timeout: 60_000 });
      // The classic "I already have a wallet" box is still there, unchanged.
      await page.locator("#wallet-body").getByRole("button", { name: "Connect wallet" }).waitFor({ timeout: 30_000 });
      await pk.getByRole("button", { name: "Claim my share" }).click();
      await pk.locator(".done-big").waitFor({ timeout: 120_000 });
      expect(await pk.innerText()).toMatch(/USDC received!/);
      claimTx = await pk.locator('a[href*="/tx/"]').getAttribute("href");
      expect(claimTx).toMatch(/\/tx\/[0-9a-f]{64}$/);
      // On chain: the brand-new C... wallet holds exactly 1 share, with no trustline step ever.
      expect(await getUsdcBalance(contractId)).toBe(10_000_000n);
      expect(await pk.innerText()).toContain("now holds 1 USDC");

      // 6. Second claim from the same wallet: "already claimed", before any fingerprint prompt.
      await page.goto(`${BASE}/l/${lifafaId}`);
      await pk.getByRole("button", { name: "Claim my share" }).click();
      await pk.locator(".warning:not([hidden])").waitFor({ timeout: 60_000 });
      expect(await pk.innerText()).toContain("already claimed");
      expect(await getUsdcBalance(contractId)).toBe(10_000_000n); // nothing more arrived
    } else {
      console.log("LIFAFA_ID not set: skipping the real claim steps.");
    }

    // 7. ALL browser data cleared → "I already have a Lifafa wallet" finds the SAME wallet from the passkey.
    await page.evaluate(() => localStorage.clear());
    await mountBox();
    expect(await text()).toContain("I already have a Lifafa wallet"); // nothing known here any more
    await click("I already have a Lifafa wallet");
    await box.locator(".done").waitFor({ timeout: 90_000 });
    expect(await box.locator("a").getAttribute("href")).toBe(href);
    expect((await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials).toHaveLength(1); // no second wallet
    // The kit saved its own verified record again, so a reload reopens it silently.
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toContain(contractId);
    await mountBox();
    expect(await text()).toContain("Your Lifafa wallet");

    console.log(`passkey wallet (virtual authenticator) ${href}\n  claim tx ${claimTx}`);
  }, 300_000);
});
