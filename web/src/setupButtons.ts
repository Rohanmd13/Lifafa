// One-tap help for a wallet that isn't ready for USDC yet, used by the claim page and the create page:
//   - "Get test XLM" (testnet Friendbot) when the account doesn't exist on testnet
//   - "Add USDC to my wallet" (a one-time USDC trustline, signed in the wallet)
import { setBusy } from "./loading";
import { errorText, isUserRejection } from "./lifafa";
import { addUsdcTrustline, fundWithFriendbot } from "./onboarding";
import { TxDidNotHappenError, TxNotConfirmedError } from "./sendTx";
import type { ConnectedWallet } from "./wallet";
import type { WalletCard } from "./walletCard";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "./walletSync";

export type SetupContext = {
  /** Where the button goes. */
  action: HTMLElement;
  wallet: ConnectedWallet;
  card: WalletCard;
  /** Asked right before a signature; false = the wallet moved to another account (the page explains). */
  readyToSign: () => Promise<boolean>;
  /** After a WalletAccountChangedError: show the account the wallet is really on now. */
  followWallet: () => Promise<void>;
  /** Show a ✓ line that stays while the page re-checks the wallet. */
  markDone: (text: string, txHash?: string) => void;
};

function draw(action: HTMLElement, label: string, help: string) {
  action.innerHTML = `
    <button type="button" class="btn btn-wide" data-f="go"></button>
    <p class="muted small" data-f="help"></p>
    <p class="error small" data-f="err" hidden></p>
  `;
  const button = action.querySelector<HTMLButtonElement>('[data-f="go"]')!;
  const err = action.querySelector<HTMLElement>('[data-f="err"]')!;
  button.textContent = label;
  action.querySelector<HTMLElement>('[data-f="help"]')!.textContent = help;
  const reset = (message?: string): void => {
    button.disabled = false;
    setBusy(button, false);
    button.textContent = label;
    if (message) {
      err.textContent = message;
      err.hidden = false;
    }
  };
  const busy = (text: string): void => {
    button.disabled = true;
    setBusy(button, true);
    button.textContent = text;
    err.hidden = true;
  };
  return { button, busy, reset };
}

export function showFriendbotButton(ctx: SetupContext): void {
  const { button, busy, reset } = draw(
    ctx.action,
    "Get test XLM (testnet only, free)",
    "Asks Stellar's testnet Friendbot for free play-money XLM. It has no real value and only works on Testnet.",
  );
  button.addEventListener("click", async () => {
    busy("Getting test XLM…");
    try {
      const outcome = await fundWithFriendbot(ctx.wallet.address);
      if (!outcome.ok) throw new Error(outcome.reason);
      ctx.markDone("✓ Test XLM received (free testnet play money).");
      await ctx.card.refresh(); // re-reads the account, which re-runs the checks
    } catch (e) {
      console.error(e);
      reset(`Could not get test XLM. Wait a minute and try again. (${errorText(e).slice(0, 160)})`);
    }
  });
}

export function showTrustlineButton(ctx: SetupContext): void {
  const { button, busy, reset } = draw(
    ctx.action,
    "Add USDC to my wallet",
    "A one-time setup so your wallet can hold USDC. Your wallet will ask you to approve it. It costs a tiny amount of test XLM.",
  );
  button.addEventListener("click", async () => {
    busy("Checking your wallet…");
    if (!(await ctx.readyToSign())) return reset();
    button.textContent = "Waiting for your wallet…";
    try {
      const hash = await addUsdcTrustline(ctx.wallet.address, ctx.card.signer(), () => {
        button.textContent = "Adding USDC…";
      });
      ctx.markDone("✓ USDC added to your wallet.", hash);
      await ctx.card.refresh(); // re-reads the account, which re-runs the checks
    } catch (e) {
      console.error(e);
      reset(
        e instanceof WalletAccountChangedError
          ? WALLET_CHANGED_MESSAGE
          : isUserRejection(e)
            ? "You cancelled in your wallet. Nothing was sent."
            : e instanceof TxNotConfirmedError
              ? "Sent, but the network has not confirmed it yet. Wait a minute, then reload the page to see if USDC was added."
              : e instanceof TxDidNotHappenError
                ? `${e.message} Nothing was changed, so you can safely try again.`
                : `Could not add USDC. (${errorText(e).slice(0, 160)})`,
      );
      if (e instanceof WalletAccountChangedError) await ctx.followWallet();
    }
  });
}
