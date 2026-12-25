// "Claim with fingerprint" box on the claim page.
// Tap 1 "I'm new: make a wallet": makes (or reopens) the passkey wallet.
// Tap 2 "Claim my share": the fingerprint signs the claim, and the share arrives in the wallet.
// In a browser that can't use passkeys (e.g. Telegram's built-in browser on iPhone, see browserCheck.ts)
// the box says "open it in Safari / Chrome" with "Copy link" (and "Open in Chrome" on Android), plus a
// small "Try Face ID anyway" link. It is recognised by the user agent OR by a too-fast NotAllowedError.
// Passkey error names and prompt times also go to the ?debug=1 line (debugLine.ts).
import {
  chromeIntentUrl,
  classifyPasskeyFailure,
  detectBrowser,
  NO_PROMPT_HINT,
  openElsewhereMessage,
  passkeysBlockedHere,
} from "./browserCheck";
import { config } from "./config";
import { noteDebugError } from "./debugLine";
import { feeLine, reportFee } from "./feeSponsor";
import { formatUsdc, shortAddress } from "./format";
import { setBusy, skeleton } from "./loading";
import { claimWithPasskey } from "./passkeyClaim";
import { passkeyWallets, passkeysSupported, type PasskeyOutcome, type PasskeyWallet } from "./passkeyWallet";
import { celebration } from "./scenes";

export interface PasskeyCardOptions {
  /** The lifafa on this page. Without it the box only shows the wallet (no claim button). */
  lifafaId?: bigint;
  /** Called after a successful claim (the page re-reads the lifafa). */
  onClaimed?: (wallet: string) => void;
}

type Failure = { errorName?: string; promptMs?: number };

export function mountPasskeyCard(box: HTMLElement, options: PasskeyCardOptions = {}): void {
  const info = detectBrowser(navigator.userAgent);
  const href = location.href; // with the greeting, which is after the "#"
  const browserName = info.os === "android" ? "Chrome" : info.os === "ios" ? "Safari" : "Chrome or Safari";
  const faceId = info.os === "ios" ? "Face ID" : "fingerprint";
  /** Set by "Try Face ID anyway": show the normal buttons even where the user agent says "blocked". */
  let tryAnyway = false;

  /** "Copy link" button + the link itself (so it can be copied by hand if the clipboard is refused). */
  const copyLinkHtml = `
    <button type="button" class="btn btn-secondary" data-f="copy">Copy link</button>`;
  const copyLinkExtra = `
    <input class="link-copy" data-f="link" readonly aria-label="Link to this lifafa" hidden />
    <p class="muted small" data-f="copied" hidden></p>`;
  const wireCopy = (root: HTMLElement): void => {
    const link = root.querySelector<HTMLInputElement>('[data-f="link"]')!;
    const copied = root.querySelector<HTMLElement>('[data-f="copied"]')!;
    link.value = href;
    root.querySelector('[data-f="copy"]')!.addEventListener("click", async () => {
      link.hidden = false;
      try {
        await navigator.clipboard.writeText(href);
        copied.textContent = `Link copied. Open ${browserName}, paste it in the address bar and go.`;
      } catch {
        link.focus();
        link.select();
        copied.textContent = "Press and hold the link above, then tap Copy.";
      }
      copied.hidden = false;
    });
  };

  // ---------- "open this link in Safari / Chrome" ----------
  /** `retry`: what "Try Face ID anyway" does. Without it (browser has no passkeys at all) no retry link. */
  const showOpenElsewhere = (retry?: () => void): void => {
    box.innerHTML = `
      <p class="warning small" data-f="msg"></p>
      <div class="wallet-buttons">
        ${info.os === "android" ? `<a class="btn" data-f="chrome">Open in Chrome</a>` : ""}
        ${copyLinkHtml}
      </div>
      ${copyLinkExtra}
      ${retry ? `<p class="small"><a href="#" data-f="retry">Try ${faceId} anyway</a></p>` : ""}
      <p class="muted small">Or claim with a wallet app below.</p>
    `;
    box.querySelector<HTMLElement>('[data-f="msg"]')!.textContent = openElsewhereMessage(info, true);
    const chrome = box.querySelector<HTMLAnchorElement>('[data-f="chrome"]');
    if (chrome) chrome.href = chromeIntentUrl(href);
    wireCopy(box);
    box.querySelector('[data-f="retry"]')?.addEventListener("click", (e) => {
      e.preventDefault();
      tryAnyway = true;
      retry?.();
    });
  };

  /**
   * After a failed passkey call: true when it was handled as "this browser blocks Face ID".
   * Otherwise returns false; the caller shows its message, with `hintArea` filled in for a
   * possible cancel on a phone (never only "try again").
   */
  const handleFailure = (out: Failure, retry: () => void, hintArea: HTMLElement): boolean => {
    noteDebugError(out.errorName, out.promptMs);
    const kind = classifyPasskeyFailure(out.errorName, out.promptMs, info);
    if (kind === "blocked") {
      showOpenElsewhere(retry);
      return true;
    }
    if (kind === "phoneCancel") {
      hintArea.innerHTML = `<p class="muted small" data-f="hint"></p><div class="wallet-buttons">${copyLinkHtml}</div>${copyLinkExtra}`;
      hintArea.querySelector<HTMLElement>('[data-f="hint"]')!.textContent = NO_PROMPT_HINT;
      wireCopy(hintArea);
      hintArea.hidden = false;
    }
    return false;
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
      <p class="muted small busy-line" data-f="busy" role="status" hidden>Follow the fingerprint / Face ID prompt. Then your share is sent (about 10 seconds)…</p>
      <p class="warning small" data-f="msg" hidden></p>
      <div data-f="hint-area" hidden></div>
    `;
    const go = area.querySelector<HTMLButtonElement>('[data-f="go"]')!;
    const busy = area.querySelector<HTMLElement>('[data-f="busy"]')!;
    const msg = area.querySelector<HTMLElement>('[data-f="msg"]')!;
    const hintArea = area.querySelector<HTMLElement>('[data-f="hint-area"]')!;
    go.addEventListener("click", async () => {
      go.disabled = true;
      setBusy(go, true);
      msg.hidden = true;
      hintArea.hidden = true;
      busy.hidden = false;
      const out = await claimWithPasskey(lifafaId);
      busy.hidden = true;
      setBusy(go, false);
      if (!out.ok) {
        if (handleFailure(out, () => showWallet(wallet), hintArea)) return;
        msg.textContent = out.message;
        msg.hidden = false;
        // Try again only makes sense for cancel / network / fee problems.
        go.disabled = out.problem === "alreadyClaimed" || out.problem === "closed";
        go.hidden = go.disabled;
        return;
      }
      area.innerHTML = `
        <p class="done done-big">${celebration("claim")}🎉 <span data-f="amount"></span> USDC received!</p>
        <p class="small"><a data-f="tx" target="_blank" rel="noopener">See the transaction on stellar.expert (testnet) ↗</a></p>
        <p class="muted small" data-f="bal" hidden></p>
        <p class="muted small" data-f="fee" hidden></p>
      `;
      if (out.paidBy) {
        const note = { paidBy: out.paidBy, why: out.why };
        reportFee(note);
        const fee = area.querySelector<HTMLElement>('[data-f="fee"]')!;
        fee.textContent = feeLine(note);
        fee.hidden = false;
      }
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
    if (!passkeysSupported()) return showOpenElsewhere(); // no passkeys at all: no retry link
    if (passkeysBlockedHere(info) && !tryAnyway) return showOpenElsewhere(() => showChoices());
    box.innerHTML = `
      <p class="muted small">No wallet app needed: your fingerprint, Face ID or Windows Hello makes a free Lifafa wallet (testnet).
        Made one before, even on another browser? Tap "I already have a Lifafa wallet".</p>
      <div class="wallet-buttons">
        <button type="button" class="btn" data-f="create">I'm new: make a wallet</button>
        <button type="button" class="btn btn-secondary" data-f="reconnect">I already have a Lifafa wallet</button>
      </div>
      <p class="muted small busy-line" data-f="busy" role="status" hidden></p>
      <p class="warning small" data-f="msg" hidden></p>
      <div data-f="hint-area" hidden></div>
    `;
    const msg = box.querySelector<HTMLElement>('[data-f="msg"]')!;
    const hintArea = box.querySelector<HTMLElement>('[data-f="hint-area"]')!;
    if (problem) {
      msg.textContent = problem.message;
      if (problem.contractId) msg.textContent += ` (Wallet: ${shortAddress(problem.contractId)})`;
      msg.hidden = false;
      // A possible cancel on a phone: also say what to do if no prompt appeared.
      if (handleFailure(problem, () => showChoices(), hintArea)) return;
    }
    const buttons = box.querySelectorAll<HTMLButtonElement>("button");
    const busy = box.querySelector<HTMLElement>('[data-f="busy"]')!;
    const run = async (action: () => Promise<PasskeyOutcome>, waitText: string): Promise<void> => {
      buttons.forEach((b) => (b.disabled = true));
      msg.hidden = true;
      hintArea.hidden = true;
      busy.textContent = waitText;
      busy.hidden = false;
      const outcome = await action();
      if (outcome.ok) return showWallet(outcome.wallet);
      showChoices(outcome); // shows the message, or the "open in Safari" note when blocked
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

  // Start. In an iPhone app's built-in browser (by user agent), Face ID never appears: say so straight away.
  if (passkeysBlockedHere(info)) return showOpenElsewhere(() => showChoices());
  // Otherwise reopen the wallet this browser used last (no prompt), else show the two buttons.
  box.replaceChildren(skeleton("Checking for a fingerprint wallet…"));
  void passkeyWallets.restore().then((wallet) => (wallet ? showWallet(wallet) : showChoices()));
}
