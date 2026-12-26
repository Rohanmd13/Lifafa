// Shared "Your wallet" card, used by the create page and the claim page.
// Connect / restore / switch / disconnect, network warning, and the account's test USDC status.
//
// Staying in step when the person switches account or network in their wallet:
//   - Varial: watched continuously (freighter-api WatchWalletChanges); the card updates by itself.
//   - Other wallets: re-checked when this tab gets focus again, if they can be asked without a popup.
//   - Before every signature, confirmAccount() asks again; the signer also verifies the signature.
import { config } from "./config";
import { formatUsdc, shortAddress } from "./format";
import { wireHeaderWallet } from "./headerWallet";
import { rememberWalletKind } from "./knownWallet";
import type { SignTransaction } from "./lifafa";
import { sk, walletOutline } from "./outlines";
import { getUsdcStatus, type UsdcStatus } from "./usdc";
import {
  connectWallet,
  disconnectWallet,
  networkNote,
  quietAddress,
  rememberAddress,
  restoreWallet,
  signAs,
  switchWallet,
  walletPassphrase,
  watchVarial,
  type ConnectedWallet,
} from "./wallet";
import { addressCheck, watchEventAction } from "./walletSync";

export type WalletState = {
  wallet?: ConnectedWallet;
  usdc?: UsdcStatus; // undefined = not connected, or could not be read
  networkOk: boolean; // false when the wallet says it is NOT on testnet
  /** What to tell the person about the wallet's network, if anything. */
  note?: string;
  /** The balance could not be read (no internet). */
  usdcFailed?: boolean;
};

export type WalletCardOptions = {
  /** Called whenever the state changes (connect, switch, disconnect, balance read). */
  onChange: (state: WalletState) => void;
  /** false: don't look for a wallet connected earlier (the dashboard is using a fingerprint wallet). */
  restore?: boolean;
};

export type WalletCard = {
  state: WalletState;
  /** Re-read network + USDC for the connected wallet (e.g. after a transaction). */
  refresh: () => Promise<void>;
  /**
   * Call right before asking for a signature. Asks the wallet which account (and, for Varial,
   * which network) it is on now. If that differs from the page, the card updates itself and this
   * returns false: do NOT sign, let the person look at the updated page first.
   */
  confirmAccount: () => Promise<boolean>;
  /** Signer for the account shown; refuses a signature from any other account. */
  signer: () => SignTransaction;
  /** Also told about every change. Returns "stop telling me". */
  listen: (onChange: (state: WalletState) => void) => () => void;
  /** The same as the card's own buttons, for a page that draws its own. They throw if no wallet was chosen. */
  connect: () => Promise<void>;
  switchTo: () => Promise<void>;
  disconnect: () => Promise<void>;
};

/** USDC balance in units if known, else undefined. */
export function usdcBalance(state: WalletState): bigint | undefined {
  return state.usdc?.kind === "ok" ? state.usdc.balance : undefined;
}

export function mountWalletCard(box: HTMLElement, options: WalletCardOptions): WalletCard {
  const state: WalletState = { networkOk: true };
  const listeners = new Set([options.onChange]);
  const changed = () => listeners.forEach((tell) => tell(state));

  let refreshRun = 0; // a newer refresh makes older, slower ones stop drawing
  let stopWatching: () => void = () => undefined;
  let lastPassphrase = "";

  // ----- drawing the connected wallet -----

  const refresh = async (): Promise<void> => {
    const run = ++refreshRun;
    const wallet = state.wallet;
    if (!wallet) return;
    box.innerHTML = `
      <dl>
        <dt>Wallet</dt><dd data-f="name"></dd>
        <dt>Address</dt><dd><a data-f="address" target="_blank" rel="noopener"></a></dd>
        <dt>Test USDC</dt><dd data-f="balance" class="muted"></dd>
      </dl>
      <p class="warning small" data-f="network-note" hidden></p>
      <div class="wallet-buttons">
        <button type="button" class="btn btn-secondary" data-f="switch">Switch wallet</button>
        <button type="button" class="btn btn-secondary" data-f="disconnect">Disconnect</button>
      </div>
    `;
    const f = (name: string) => box.querySelector<HTMLElement>(`[data-f="${name}"]`)!;

    f("balance").innerHTML = `${sk(5)}<span class="sr-only">Checking…</span>`;
    f("name").textContent = wallet.walletName;
    wireHeaderWallet(box, wallet.address);
    const link = f("address") as HTMLAnchorElement;
    link.textContent = shortAddress(wallet.address);
    link.title = wallet.address;
    link.href = `${config.explorerUrl}/account/${encodeURIComponent(wallet.address)}`;

    f("switch").addEventListener("click", () => void onSwitch());
    f("disconnect").addEventListener("click", () => void disconnect());

    state.usdc = undefined;
    state.usdcFailed = false;
    changed(); // tell the page "checking…" right away

    const note = await networkNote(wallet);
    if (run !== refreshRun) return;
    // Only a definite "not Testnet" blocks; the LOBSTR note is a caution, not a block.
    state.networkOk = !note || !/not on Testnet/.test(note);
    state.note = note;
    if (note) {
      f("network-note").textContent = note;
      f("network-note").hidden = false;
    }

    const balance = f("balance");
    let status: UsdcStatus;
    try {
      status = await getUsdcStatus(wallet.address);
    } catch (err) {
      console.error(err);
      if (run !== refreshRun) return;
      balance.textContent = "Could not read balance. Check your internet and reload.";
      balance.classList.add("error");
      state.usdcFailed = true;
      changed();
      return;
    }
    if (run !== refreshRun) return;

    state.usdc = status;
    balance.classList.remove("muted");
    if (status.kind === "ok") {
      balance.textContent = `${formatUsdc(status.balance)} USDC`;
    } else if (status.kind === "noTrustline") {
      balance.textContent = "No USDC trustline";
      balance.classList.add("error");
    } else {
      balance.textContent = "Account not on Testnet";
      balance.classList.add("error");
    }
    changed();
  };

  // ----- following the wallet -----

  /** The wallet is now on another account: show that one (and remember it for reloads). */
  const followAccount = (address: string): void => {
    if (!state.wallet || state.wallet.address === address) return;
    state.wallet = rememberAddress(state.wallet, address);
    void refresh();
  };

  const startWatching = (wallet: ConnectedWallet): void => {
    stopWatching();
    lastPassphrase = "";
    stopWatching = watchVarial(wallet.walletId, (event) => {
      const shown = state.wallet;
      if (!shown) return;
      const action = watchEventAction(shown.address, lastPassphrase, event);
      if (!event.error && event.networkPassphrase) lastPassphrase = event.networkPassphrase;
      if (action.kind === "addressChanged") followAccount(action.address);
      if (action.kind === "networkChanged") void refresh(); // re-reads network warning + checks
    });
  };

  /** Ask the wallet (quietly) which account it is on; follow it if it changed. */
  let checking = false;
  const checkNow = async (): Promise<"same" | "changed" | "unknown"> => {
    const wallet = state.wallet;
    if (!wallet || checking) return "unknown";
    checking = true;
    try {
      const check = addressCheck(wallet.address, await quietAddress(wallet.walletId));
      if (check.kind === "changed") followAccount(check.address);
      return check.kind;
    } finally {
      checking = false;
    }
  };

  // Wallets we can't watch: look again when the person comes back to this tab.
  const onFocus = () => {
    if (document.visibilityState === "visible") void checkNow();
  };
  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onFocus);

  const connected = (wallet: ConnectedWallet): void => {
    state.wallet = wallet;
    startWatching(wallet);
    void refresh();
  };

  // ----- connect / switch / disconnect -----

  const chosen = (wallet: ConnectedWallet): void => {
    rememberWalletKind("app");
    connected(wallet);
  };
  const connect = async (): Promise<void> => chosen(await connectWallet());

  const switchTo = async (): Promise<void> => {
    stopWatching();
    try {
      chosen(await switchWallet()); // disconnect + wallet picker, in one tap
    } catch (err) {
      showDisconnected("No wallet chosen. Tap Connect wallet to pick one.");
      throw err;
    }
  };
  const onSwitch = (): Promise<void> => switchTo().catch(console.error);

  const disconnect = async (): Promise<void> => {
    stopWatching();
    await disconnectWallet().catch(console.error);
    showDisconnected();
  };

  const showDisconnected = (error?: string): void => {
    refreshRun++; // stop any refresh still running for the old wallet
    stopWatching();
    state.wallet = undefined;
    state.usdc = undefined;
    state.networkOk = true;
    state.note = undefined;
    state.usdcFailed = false;
    changed();
    box.innerHTML = `
      <p class="muted small">Freighter (now called Varial), xBull or LOBSTR, set to <strong>Testnet</strong>.</p>
      <button type="button" class="btn" data-f="connect">Connect wallet</button>
      <p class="error small" data-f="connect-error" hidden></p>
    `;
    wireHeaderWallet(box);
    const errorLine = box.querySelector<HTMLElement>('[data-f="connect-error"]')!;
    if (error) {
      errorLine.textContent = error;
      errorLine.hidden = false;
    }
    box.querySelector<HTMLButtonElement>('[data-f="connect"]')!.addEventListener("click", async () => {
      try {
        await connect();
      } catch (err) {
        console.error(err);
        showDisconnected("Wallet not connected. Open your wallet, unlock it, and try again.");
      }
    });
  };

  // ----- before signing -----

  const confirmAccount = async (): Promise<boolean> => {
    const wallet = state.wallet;
    if (!wallet) return false;
    if ((await checkNow()) === "changed") return false; // the card is now showing the new account
    const passphrase = await walletPassphrase(); // Varial can tell; others return undefined
    if (passphrase && passphrase !== config.networkPassphrase) {
      await refresh(); // shows the "not on Testnet" warning and blocks the buttons
      return false;
    }
    return true;
  };

  const signer = (): SignTransaction => {
    if (!state.wallet) throw new Error("No wallet connected.");
    return signAs(state.wallet.address);
  };

  // Start: reuse a wallet connected earlier in this browser, else show the Connect button.
  box.innerHTML = walletOutline();
  void (options.restore === false ? Promise.resolve(undefined) : restoreWallet()).then((saved) => {
    if (saved) {
      connected(saved);
      void checkNow(); // it may have switched account while the page was closed
    } else {
      showDisconnected();
    }
  });

  const listen = (tell: (state: WalletState) => void) => {
    listeners.add(tell);
    return () => void listeners.delete(tell);
  };
  return { state, refresh, confirmAccount, signer, listen, connect, switchTo, disconnect };
}
