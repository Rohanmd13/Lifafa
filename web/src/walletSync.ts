// Keeping the page in step with the wallet when the person switches account or network.
// Pure helpers (no DOM, no wallet calls), so every rule here is unit-tested.
import { Keypair, TransactionBuilder } from "lifafa";

export const VARIAL_ID = "varial";
export const XBULL_ID = "xbull";
export const LOBSTR_ID = "lobstr";

/**
 * Can we ask this wallet for its current address WITHOUT opening any window or prompt?
 * - Varial: yes (we ask with skipRequestAccess).
 * - LOBSTR: yes (the extension "simply returns the public key", or "" if not connected).
 * - xBull: only with the browser extension; the xBull web wallet opens a popup to answer.
 */
export function canCheckQuietly(walletId: string, hasXbullExtension: boolean): boolean {
  if (walletId === VARIAL_ID || walletId === LOBSTR_ID) return true;
  if (walletId === XBULL_ID) return hasXbullExtension;
  return false;
}

export type AddressCheck = { kind: "same" } | { kind: "changed"; address: string } | { kind: "unknown" };

/** Compare the address on screen with what the wallet says now ("" / undefined = can't tell). */
export function addressCheck(shown: string, fromWallet: string | undefined): AddressCheck {
  if (!fromWallet) return { kind: "unknown" };
  if (!isAccountAddress(fromWallet)) return { kind: "unknown" };
  return fromWallet === shown ? { kind: "same" } : { kind: "changed", address: fromWallet };
}

export type WatchEvent = { address: string; networkPassphrase: string; error?: unknown };
export type WatchAction =
  | { kind: "ignore" }
  | { kind: "addressChanged"; address: string }
  | { kind: "networkChanged"; networkPassphrase: string };

/**
 * What to do with one event from Varial's WatchWalletChanges.
 * `lastPassphrase` is the network we last saw ("" before the first event).
 * Locked wallet / errors arrive as an error with an empty address: ignore them (don't log the person out).
 */
export function watchEventAction(shown: string, lastPassphrase: string, event: WatchEvent): WatchAction {
  if (event.error || !event.address) return { kind: "ignore" };
  const check = addressCheck(shown, event.address);
  if (check.kind === "changed") return { kind: "addressChanged", address: check.address };
  if (lastPassphrase && event.networkPassphrase && event.networkPassphrase !== lastPassphrase) {
    return { kind: "networkChanged", networkPassphrase: event.networkPassphrase };
  }
  return { kind: "ignore" };
}

/** True if the signed transaction carries a valid signature from `address` (the account shown). */
export function signedBy(signedXdr: string, networkPassphrase: string, address: string): boolean {
  const tx = TransactionBuilder.fromXDR(signedXdr, networkPassphrase);
  const key = Keypair.fromPublicKey(address);
  const hash = tx.hash();
  return tx.signatures.some((s) => {
    try {
      return key.verify(hash, s.signature());
    } catch {
      return false;
    }
  });
}

/** Shown when the wallet moved to another account (or network) just before signing. */
export const WALLET_CHANGED_MESSAGE =
  "Your wallet is now on a different account or network, so nothing was signed. " +
  "The page has been updated to match. Check it and tap again.";

/** Thrown instead of signing/sending when the wallet is no longer on the account shown on the page. */
export class WalletAccountChangedError extends Error {
  constructor() {
    super(WALLET_CHANGED_MESSAGE);
    this.name = "WalletAccountChangedError";
  }
}

function isAccountAddress(text: string): boolean {
  try {
    Keypair.fromPublicKey(text);
    return true;
  } catch {
    return false;
  }
}
