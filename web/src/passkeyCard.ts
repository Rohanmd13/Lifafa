// "Claim with fingerprint" box on the claim page.
// Step 3: makes or reopens the passkey wallet and shows its address. (Claiming with it is step 4.)
import { config } from "./config";
import { shortAddress } from "./format";
import { passkeyWallets, passkeysSupported, type PasskeyOutcome, type PasskeyWallet } from "./passkeyWallet";

export function mountPasskeyCard(box: HTMLElement): void {
  const showWallet = (wallet: PasskeyWallet): void => {
    const link = `${config.explorerUrl}/contract/${wallet.contractId}`;
    box.innerHTML = `
      <p class="done">Your Lifafa wallet: <span data-f="addr"></span></p>
      <p class="small"><a data-f="link" target="_blank" rel="noopener">See it on stellar.expert (testnet) ↗</a></p>
    `;
    const addr = box.querySelector<HTMLElement>('[data-f="addr"]')!;
    addr.textContent = shortAddress(wallet.contractId);
    addr.title = wallet.contractId;
    box.querySelector<HTMLAnchorElement>('[data-f="link"]')!.href = link;
  };

  const showChoices = (problem?: PasskeyOutcome & { ok: false }): void => {
    if (!passkeysSupported()) {
      box.innerHTML = `<p class="warning small" data-f="msg"></p>`;
      box.querySelector<HTMLElement>('[data-f="msg"]')!.textContent =
        "Fingerprint wallets don't work in this browser. Open this link in Chrome (Android) or Safari (iPhone), " +
        "not inside WhatsApp or Telegram, or use a wallet you already have below.";
      return;
    }
    box.innerHTML = `
      <p class="muted small">No wallet app needed: your fingerprint, Face ID or Windows Hello makes a free Lifafa wallet (testnet).</p>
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
      if (outcome.ok) showWallet(outcome.wallet);
      else showChoices(outcome);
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

  // Start: reopen the wallet this browser used last (no prompt), else show the two buttons.
  box.innerHTML = `<p class="muted small">Checking for a fingerprint wallet…</p>`;
  void passkeyWallets.restore().then((wallet) => (wallet ? showWallet(wallet) : showChoices()));
}
