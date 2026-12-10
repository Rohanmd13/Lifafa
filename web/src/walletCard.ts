// Shared "Your wallet" card, used by the create page and the claim page.
// Connect / restore / disconnect, network warning, and the account's test USDC status.
import { config } from "./config";
import { formatUsdc, shortAddress } from "./format";
import { getUsdcStatus, type UsdcStatus } from "./usdc";
import { connectWallet, disconnectWallet, networkNote, restoreWallet, type ConnectedWallet } from "./wallet";

export type WalletState = {
  wallet?: ConnectedWallet;
  usdc?: UsdcStatus; // undefined = not connected, or could not be read
  networkOk: boolean; // false when the wallet says it is NOT on testnet
};

export type WalletCardOptions = {
  /** Show the "no trustline" / "not on testnet" help under the balance (create page). */
  showUsdcHelp: boolean;
  /** Called whenever the state changes (connect, disconnect, balance read). */
  onChange: (state: WalletState) => void;
};

export type WalletCard = {
  state: WalletState;
  /** Re-read network + USDC for the connected wallet (e.g. after a transaction). */
  refresh: () => Promise<void>;
};

/** USDC balance in units if known, else undefined. */
export function usdcBalance(state: WalletState): bigint | undefined {
  return state.usdc?.kind === "ok" ? state.usdc.balance : undefined;
}

export function mountWalletCard(box: HTMLElement, options: WalletCardOptions): WalletCard {
  const state: WalletState = { networkOk: true };
  const changed = () => options.onChange(state);

  const refresh = async (): Promise<void> => {
    const wallet = state.wallet;
    if (!wallet) return;
    box.innerHTML = `
      <dl>
        <dt>Wallet</dt><dd data-f="name"></dd>
        <dt>Address</dt><dd><a data-f="address" target="_blank" rel="noopener"></a></dd>
        <dt>Test USDC</dt><dd data-f="balance" class="muted">Checking…</dd>
      </dl>
      <p class="note small" data-f="usdc-note" hidden></p>
      <p class="warning small" data-f="network-note" hidden></p>
      <button type="button" class="btn btn-secondary" data-f="disconnect">Disconnect</button>
    `;
    const f = (name: string) => box.querySelector<HTMLElement>(`[data-f="${name}"]`)!;

    f("name").textContent = wallet.walletName;
    const link = f("address") as HTMLAnchorElement;
    link.textContent = shortAddress(wallet.address);
    link.title = wallet.address;
    link.href = `${config.explorerUrl}/account/${encodeURIComponent(wallet.address)}`;

    f("disconnect").addEventListener("click", async () => {
      await disconnectWallet().catch(console.error);
      showDisconnected();
    });

    state.usdc = undefined;
    changed(); // tell the page "checking…" right away

    const note = await networkNote(wallet);
    // Only a definite "not Testnet" blocks; the LOBSTR note is a caution, not a block.
    state.networkOk = !note || !/not on Testnet/.test(note);
    if (note) {
      f("network-note").textContent = note;
      f("network-note").hidden = false;
    }

    const balance = f("balance");
    const usdcNote = f("usdc-note");
    try {
      const status = await getUsdcStatus(wallet.address);
      state.usdc = status;
      balance.classList.remove("muted");
      if (status.kind === "ok") {
        balance.textContent = `${formatUsdc(status.balance)} USDC`;
      } else if (status.kind === "noTrustline") {
        balance.textContent = "No USDC trustline";
        balance.classList.add("error");
        if (options.showUsdcHelp) {
          usdcNote.textContent =
            "This account has no USDC trustline, so it cannot hold test USDC yet. " +
            `In your wallet, add the asset USDC with issuer ${config.usdc.issuer} (Testnet).`;
          usdcNote.hidden = false;
        }
      } else {
        balance.textContent = "Account not on Testnet";
        balance.classList.add("error");
        if (options.showUsdcHelp) {
          usdcNote.textContent =
            "This address does not exist on Testnet yet. Fund it with test XLM first " +
            "(Friendbot, or the 'Fund' button in your wallet), then add a USDC trustline.";
          usdcNote.hidden = false;
        }
      }
    } catch (err) {
      console.error(err);
      balance.textContent = "Could not read balance. Check your internet and reload.";
      balance.classList.add("error");
    }
    changed();
  };

  const showDisconnected = (error?: string): void => {
    state.wallet = undefined;
    state.usdc = undefined;
    state.networkOk = true;
    changed();
    box.innerHTML = `
      <p class="muted small">Freighter (now called Varial), xBull or LOBSTR, set to <strong>Testnet</strong>.</p>
      <button type="button" class="btn" data-f="connect">Connect wallet</button>
      <p class="error small" data-f="connect-error" hidden></p>
    `;
    const errorLine = box.querySelector<HTMLElement>('[data-f="connect-error"]')!;
    if (error) {
      errorLine.textContent = error;
      errorLine.hidden = false;
    }
    box.querySelector<HTMLButtonElement>('[data-f="connect"]')!.addEventListener("click", async () => {
      try {
        state.wallet = await connectWallet();
        await refresh();
      } catch (err) {
        console.error(err);
        showDisconnected("Wallet not connected. Open your wallet, unlock it, and try again.");
      }
    });
  };

  // Start: reuse a wallet connected earlier in this browser, else show the Connect button.
  box.innerHTML = `<p class="muted small">Checking for a connected wallet…</p>`;
  void restoreWallet().then((saved) => {
    if (saved) {
      state.wallet = saved;
      void refresh();
    } else {
      showDisconnected();
    }
  });

  return { state, refresh };
}
