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
import { passkeyOpen, rememberWalletKind } from "./knownWallet";
import { setBusy } from "./loading";
import { fingerprintOutline } from "./outlines";
import { claimWithPasskey } from "./passkeyClaim";
import { passkeyWallets, passkeysSupported, type PasskeyOutcome, type PasskeyWallet } from "./passkeyWallet";
import { successPanel } from "./success";

export interface PasskeyCardOptions {
  /** The lifafa on this page. Without it the box only shows the wallet (no claim button). */
  lifafaId?: bigint;
  /** Called after a successful claim (the page re-reads the lifafa). */
  onClaimed?: (wallet: string, panel: HTMLElement) => void;
  /** A wallet is open (made, reopened, or found again). `asked`: the person just chose it here. */
  onWallet?: (wallet: PasskeyWallet, asked: boolean) => void;
  /** Always show the choices first, and always ask for the fingerprint: for choosing another wallet. */
  fresh?: boolean;
  /** Opens the "wallet app" part of the page, which is folded away at first. */
  useWalletApp?: () => void;
}

type Failure = { errorName?: string; promptMs?: number };

export function mountPasskeyCard(box: HTMLElement, options: PasskeyCardOptions = {}): void {
  const info = detectBrowser(navigator.userAgent);
  const href = location.href; // with the greeting, which is after the "#"
  const browserName = info.os === "android" ? "Chrome" : info.os === "ios" ? "Safari" : "Chrome or Safari";
  const faceId = info.os === "ios" ? "Face ID" : "fingerprint";
  /** "Use a wallet app": hidden by style.css once that part is open. */
  const walletAppHtml = options.useWalletApp ? `<button type="button" class="btn btn-secondary" data-f="walletapp">Use a wallet app</button>` : "";
  const wireWalletApp = (): void => box.querySelector('[data-f="walletapp"]')?.addEventListener("click", () => options.useWalletApp?.());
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
    options.useWalletApp?.(); // the other way to claim, "below"
    box.innerHTML = `
      <p class="warning small" data-f="msg"></p>
      <div class="wallet-buttons">
        ${info.os === "android" ? `<a class="btn" data-f="chrome">Open in Chrome</a>` : ""}
        ${copyLinkHtml}
      </div>
      ${copyLinkExtra}
      ${retry ? `<p class="small"><a href="#" data-f="retry">Try ${faceId} anyway</a></p>` : ""}
      <p class="muted small">Or use a wallet app below.</p>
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

  const showWallet = (wallet: PasskeyWallet, asked = false): void => {
    if (asked) rememberWalletKind("passkey");
    options.onWallet?.(wallet, asked);
    box.innerHTML = `
      <p class="done">Your Lifafa wallet: <span data-f="addr"></span></p>
      <p class="small"><a data-f="link" target="_blank" rel="noopener">See it on stellar.expert (testnet) ↗</a></p>
      <div data-f="claim"></div>
      ${walletAppHtml && `<div class="wallet-buttons">${walletAppHtml}</div>`}
    `;
    wireWalletApp();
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
      const note = out.paidBy && { paidBy: out.paidBy, why: out.why };
      if (note) reportFee(note);
      const panel = successPanel({
        kind: "claim",
        title: `You got ${formatUsdc(out.amount)} USDC`,
        lines: [
          "It's in your Lifafa wallet, opened with your fingerprint or face.",
          out.balance !== undefined ? `The wallet now holds ${formatUsdc(out.balance)} USDC.` : "",
          note ? feeLine(note) : "",
        ],
        txHash: out.txHash,
      });
      rememberWalletKind("passkey"); // used last: the dashboard opens with it
      if (options.onClaimed) options.onClaimed(wallet.contractId, panel);
      else area.replaceChildren(panel);
    });
  };

  const showChoices = (problem?: PasskeyOutcome & { ok: false }): void => {
    if (!passkeysSupported()) return showOpenElsewhere(); // no passkeys at all: no retry link
    if (passkeysBlockedHere(info) && !tryAnyway) return showOpenElsewhere(() => showChoices());
    box.innerHTML = `
      <button type="button" class="btn btn-wide btn-claim" data-f="create">I'm new: make a wallet</button>
      <div class="wallet-buttons">
        <button type="button" class="btn btn-secondary" data-f="reconnect">I already have a Lifafa wallet</button>
        ${walletAppHtml}
      </div>
      <p class="muted small busy-line" data-f="busy" role="status" hidden></p>
      <p class="warning small" data-f="msg" hidden></p>
      <div data-f="hint-area" hidden></div>
      <p class="muted small center">Your fingerprint, Face ID or Windows Hello is all you need. We never ask for a secret key.
        Made a wallet before, even in another browser? Choose "I already have a Lifafa wallet".</p>
    `;
    wireWalletApp();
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
      if (outcome.ok) return showWallet(outcome.wallet, true);
      showChoices(outcome); // shows the message, or the "open in Safari" note when blocked
    };
    box.querySelector('[data-f="create"]')!.addEventListener("click", () =>
      void run(
        passkeyWallets.create,
        "Follow the fingerprint / Face ID / Windows Hello prompt. Then your wallet is set up on testnet (about 10–20 seconds)…",
      ),
    );
    box.querySelector('[data-f="reconnect"]')!.addEventListener("click", () =>
      void run(() => passkeyWallets.reconnect(options.fresh), "Follow the fingerprint / Face ID / Windows Hello prompt…"),
    );
  };

  // Start. In an iPhone app's built-in browser (by user agent), Face ID never appears: say so straight away.
  if (passkeysBlockedHere(info)) return showOpenElsewhere(() => showChoices());
  if (options.fresh) return showChoices();
  // Otherwise reopen the wallet this browser used last (no prompt), else show the two buttons.
  box.innerHTML = fingerprintOutline(passkeyOpen(), options.lifafaId !== undefined);
  void passkeyWallets.restore().then((wallet) => (wallet ? showWallet(wallet) : showChoices()));
}
