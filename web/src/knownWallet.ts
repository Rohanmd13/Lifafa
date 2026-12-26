// Which kind of wallet was used last in this browser: a wallet app or a fingerprint wallet. Only the word is
// kept. The address and the passkey stay where the wallet libraries keep them. Tiny on purpose: the first
// screen uses it to choose between "Connect" and the dashboard's outline.
export type WalletKind = "app" | "passkey";
const KEY = "lifafa:wallet";
const APP_ADDRESS = "@StellarWalletsKit/activeAddress"; // written by Stellar Wallets Kit
const PASSKEY_SESSION = "smart-account-kit:session:lifafa:passkey"; // written by Smart Account Kit

type Store = Pick<Storage, "getItem">;

/** Undefined when no wallet is connected here. */
export function knownWallet(store?: Store): WalletKind | undefined {
  try {
    const s = store ?? localStorage;
    const here = { app: !!s.getItem(APP_ADDRESS), passkey: !!s.getItem(PASSKEY_SESSION) };
    const last = s.getItem(KEY);
    if ((last === "app" || last === "passkey") && here[last]) return last;
    return here.app ? "app" : here.passkey ? "passkey" : undefined;
  } catch {
    return undefined; // storage blocked
  }
}

/** A fingerprint wallet is still open in this browser. */
export function passkeyOpen(): boolean {
  try {
    return !!localStorage.getItem(PASSKEY_SESSION);
  } catch {
    return false;
  }
}

export function rememberWalletKind(kind: WalletKind): void {
  try {
    localStorage.setItem(KEY, kind);
  } catch {
    // storage blocked: the dashboard asks again next time
  }
}
