// "Claim with fingerprint" box on the claim page.
// Tap 1 "Claim with fingerprint": makes (or reopens) the passkey wallet.
// Tap 2 "Claim my share": the fingerprint signs the claim, and the share arrives in the wallet.
// In a browser that can't use passkeys (e.g. Telegram's built-in browser on iPhone, see browserCheck.ts)
// the box says "open it in Safari / Chrome" with "Copy link" (and "Open in Chrome" on Android).
// Passkey error names also go to the ?debug=1 line (debugLine.ts).
import {
  chromeIntentUrl,
  detectBrowser,
  isInAppBlock,
  openElsewhereMessage,
  passkeysBlockedHere,
} from "./browserCheck";
import { config } from "./config";
import { noteDebugError } from "./debugLine";
import { formatUsdc, shortAddress } from "./format";
import { claimWithPasskey } from "./passkeyClaim";
import { passkeyWallets, passkeysSupported, type PasskeyOutcome, type PasskeyWallet } from "./passkeyWallet";

export interface PasskeyCardOptions {
  /** The lifafa on this page. Without it the box only shows the wallet (no claim button). */
  lifafaId?: bigint;
  /** Called after a successful claim (the page re-reads the lifafa). */
  onClaimed?: (wallet: string) => void;
}

export function mountPasskeyCard(box: HTMLElement, options: PasskeyCardOptions = {}): void {
  const info = detectBrowser(navigator.userAgent);
  const noteError = noteDebugError; // shows on the ?debug=1 line (debugLine.ts)

  // ---------- "open this link in Safari / Chrome" ----------
  const showOpenElsewhere = (): void => {
    const href = location.href.split("#")[0];
    const browser = info.os === "android" ? "Chrome" : info.os === "ios" ? "Safari" : "Chrome or Safari";
    box.innerHTML = `
      <p class="warning small" data-f="msg"></p>
      <div class="wallet-buttons">
        ${info.os === "android" ? `<a class="btn" data-f="chrome">Open in Chrome</a>` : ""}
        <button type="button" class="btn btn-secondary" data-f="copy">Copy link</button>
      </div>
      <input class="link-copy" data-f="link" readonly aria-label="Link to this lifafa" />
      <p class="muted small" data-f="copied" hidden></p>
      <p class="muted small">Or claim with a wallet app below.</p>
    `;
    box.querySelector<HTMLElement>('[data-f="msg"]')!.textContent = openElsewhereMessage(info);
    const link = box.querySelector<HTMLInputElement>('[data-f="link"]')!;
    link.value = href;
    const chrome = box.querySelector<HTMLAnchorElement>('[data-f="chrome"]');
    if (chrome) chrome.href = chromeIntentUrl(href);
    const copied = box.querySelector<HTMLElement>('[data-f="copied"]')!;
    box.querySelector('[data-f="copy"]')!.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(href);
        copied.textContent = `Link copied. Open ${browser}, paste it in the address bar and go.`;
      } catch {
        link.focus();
        link.select();
        copied.textContent = "Press and hold the link above, then tap Copy.";
      }
      copied.hidden = false;
    });
  };

  const showWallet = (wallet: PasskeyWallet): void => {
    box.innerHTML = `
      <p class="done">Your Lifafa wallet: <span data-f="addr"></span></p>
      <p class="small"><a data-f="link" target="_blank" rel="noopener">See it on stellar.expert (testnet) ↗</a></p>
      <div data-f="claim"></div>
    `;
    const addr = box.querySelector<HTMLElement>('[data-f="addr"]')!;
    addr.textContent = shortAddress(wallet.contractId);
    addr.title = wallet.contractId;
    box.querySelector<HTMLAnchorElement>('[data-f="link"]')!.href = `${config.explorerUrl}/contract/${wallet.contractId}`;
    if (options.lifafaId !== undefined) showClaim(box.querySelector<HTMLElement>('[data-f="claim"]')!, options.lifafaId, wallet);
  };

  const showClaim = (area: HTMLElement, lifafaId: bigint, wallet: PasskeyWallet): void => {
    area.innerHTML = `
      <button type="button" class="btn btn-claim btn-wide" data-f="go">Claim my share</button>
      <p class="muted small" data-f="busy" hidden>Follow the fingerprint / Face ID prompt. Then your share is sent (about 10 seconds)…</p>
      <p class="warning small" data-f="msg" hidden></p>
    `;
    const go = area.querySelector<HTMLButtonElement>('[data-f="go"]')!;
    const busy = area.querySelector<HTMLElement>('[data-f="busy"]')!;
    const msg = area.querySelector<HTMLElement>('[data-f="msg"]')!;
    go.addEventListener("click", async () => {
      go.disabled = true;
      msg.hidden = true;
      busy.hidden = false;
      const out = await claimWithPasskey(lifafaId);
      busy.hidden = true;
      if (!out.ok) {
        noteError(out.errorName);
        if (isInAppBlock(out.errorName, info)) return showOpenElsewhere();
        msg.textContent = out.message;
        msg.hidden = false;
        // Try again only makes sense for cancel / network / fee problems.
        go.disabled = out.problem === "alreadyClaimed" || out.problem === "closed";
        go.hidden = go.disabled;
        return;
      }
      area.innerHTML = `
        <p class="done done-big">🎉 <span data-f="amount"></span> USDC received!</p>
        <p class="small"><a data-f="tx" target="_blank" rel="noopener">See the transaction on stellar.expert (testnet) ↗</a></p>
        <p class="muted small" data-f="bal" hidden></p>
      `;
      area.querySelector<HTMLElement>('[data-f="amount"]')!.textContent = formatUsdc(out.amount);
      area.querySelector<HTMLAnchorElement>('[data-f="tx"]')!.href = `${config.explorerUrl}/tx/${out.txHash}`;
      if (out.balance !== undefined) {
        const bal = area.querySelector<HTMLElement>('[data-f="bal"]')!;
        bal.textContent = `Your Lifafa wallet now holds ${formatUsdc(out.balance)} USDC.`;
        bal.hidden = false;
      }
      options.onClaimed?.(wallet.contractId);
    });
  };

  const showChoices = (problem?: PasskeyOutcome & { ok: false }): void => {
    if (!passkeysSupported() || passkeysBlockedHere(info)) return showOpenElsewhere();
    box.innerHTML = `
      <p class="muted small">No wallet app needed: your fingerprint, Face ID or Windows Hello makes a free Lifafa wallet (testnet).
        Made one before, even on another browser? Tap "Use my fingerprint wallet".</p>
      <div class="wallet-buttons">
        <button type="button" class="btn" data-f="create">Claim with fingerprint</button>
        <button type="button" class="btn btn-secondary" data-f="reconnect">Use my fingerprint wallet</button>
      </div>
      <p class="muted small" data-f="busy" hidden></p>
      <p class="warning small" data-f="msg" hidden></p>
    `;
    const msg = box.querySelector<HTMLElement>('[data-f="msg"]')!;
    if (problem) {
      msg.textContent = problem.message;
      if (problem.contractId) msg.textContent += ` (Wallet: ${shortAddress(problem.contractId)})`;
      msg.hidden = false;
    }
    const buttons = box.querySelectorAll<HTMLButtonElement>("button");
    const busy = box.querySelector<HTMLElement>('[data-f="busy"]')!;
    const run = async (action: () => Promise<PasskeyOutcome>, waitText: string): Promise<void> => {
      buttons.forEach((b) => (b.disabled = true));
      msg.hidden = true;
      busy.textContent = waitText;
      busy.hidden = false;
      const outcome = await action();
      if (outcome.ok) return showWallet(outcome.wallet);
      noteError(outcome.errorName);
      if (isInAppBlock(outcome.errorName, info)) return showOpenElsewhere();
      showChoices(outcome);
    };
    box.querySelector('[data-f="create"]')!.addEventListener("click", () =>
      void run(
        passkeyWallets.create,
        "Follow the fingerprint / Face ID / Windows Hello prompt. Then your wallet is set up on testnet (about 10–20 seconds)…",
      ),
    );
    box.querySelector('[data-f="reconnect"]')!.addEventListener("click", () =>
      void run(passkeyWallets.reconnect, "Follow the fingerprint / Face ID / Windows Hello prompt…"),
    );
  };

  // Start. In an iPhone app's built-in browser, Face ID never appears: say so straight away.
  if (passkeysBlockedHere(info)) return showOpenElsewhere();
  // Otherwise reopen the wallet this browser used last (no prompt), else show the two buttons.
  box.innerHTML = `<p class="muted small">Checking for a fingerprint wallet…</p>`;
  void passkeyWallets.restore().then((wallet) => (wallet ? showWallet(wallet) : showChoices()));
}
