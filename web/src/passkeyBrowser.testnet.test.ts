// OPT-IN live browser test that WRITES to Stellar TESTNET: real Chrome, real WebAuthn, real wallet deploy.
// Instead of a fingerprint it uses Chrome's VIRTUAL AUTHENTICATOR (the same one as DevTools → WebAuthn).
// Needs Google Chrome installed. Skipped unless LIFAFA_LIVE_WRITE=1. Run it in PowerShell with:
//   $env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/passkeyBrowser.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
//
// It starts the app on http://localhost:5199, puts the "Claim with fingerprint" box on a page
// (no open lifafa is needed), and checks: cancel → create → reload → reconnect → "data cleared".
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const live = env?.LIFAFA_LIVE_WRITE === "1";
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

  it("cancel, create, reload, reconnect, and 'data cleared' all show the right thing", async () => {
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
    await click("Claim with fingerprint");
    await box.locator(".warning:not([hidden])").waitFor({ timeout: 90_000 });
    expect(await text()).toContain("cancelled");

    // 2. Create → wallet deployed on testnet (fee payer pays).
    await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: true });
    await click("Claim with fingerprint");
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

    // 4. Saved login gone, record kept → "Use my fingerprint wallet" reopens the same wallet.
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("session")).forEach((k) => localStorage.removeItem(k)));
    await mountBox();
    await click("Use my fingerprint wallet");
    await box.locator(".done").waitFor({ timeout: 60_000 });
    expect(await box.locator("a").getAttribute("href")).toBe(href);

    // 5. All browser data cleared → clear message with the wallet's address, no second wallet.
    await page.evaluate(() => localStorage.clear());
    await mountBox();
    await click("Use my fingerprint wallet");
    await box.locator(".warning:not([hidden])").waitFor({ timeout: 60_000 });
    expect(await text()).toContain("made in a different browser");
    expect((await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials).toHaveLength(1);

    console.log(`passkey wallet (virtual authenticator) ${href}`);
  }, 300_000);
});
