// Classic wallets through Stellar Wallets Kit, on TESTNET only.
// Wallets offered: Freighter (now called "Varial"), xBull, LOBSTR.
// The kit only remembers the connected PUBLIC address in this browser (localStorage). No keys.
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { activeAddress } from "@creit.tech/stellar-wallets-kit/state";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";
import { LobstrModule } from "@creit.tech/stellar-wallets-kit/modules/lobstr";
import { WatchWalletChanges } from "@stellar/freighter-api";
import { config } from "./config";
import type { SignTransaction } from "./lifafa";
import { walletNetworkNote } from "./walletNotes";
import { canCheckQuietly, signedBy, VARIAL_ID, WalletAccountChangedError, type WatchEvent } from "./walletSync";

let started = false;

function start(): void {
  if (started) return;
  StellarWalletsKit.init({
    network: Networks.TESTNET,
    modules: [new VarialModule(), new xBullModule(), new LobstrModule()],
    authModal: { showInstallLabel: true, hideUnsupportedWallets: false },
  });
  started = true;
}

export type ConnectedWallet = { address: string; walletId: string; walletName: string };

function current(address: string): ConnectedWallet {
  const m = StellarWalletsKit.selectedModule;
  return { address, walletId: m.productId, walletName: m.productName };
}

/** Opens the kit's wallet picker. Resolves with the chosen wallet's public address. */
export async function connectWallet(): Promise<ConnectedWallet> {
  start();
  const { address } = await StellarWalletsKit.authModal();
  return current(address);
}

/** If the user connected before (same browser), return that wallet without a popup. */
export async function restoreWallet(): Promise<ConnectedWallet | undefined> {
  start();
  try {
    const { address } = await StellarWalletsKit.getAddress();
    return address ? current(address) : undefined;
  } catch {
    return undefined;
  }
}

export async function disconnectWallet(): Promise<void> {
  start();
  await StellarWalletsKit.disconnect();
}

/** Plain-language warning if the wallet is not (or may not be) on Testnet. */
export async function networkNote(wallet: ConnectedWallet): Promise<string | undefined> {
  let passphrase: string | undefined;
  try {
    passphrase = (await StellarWalletsKit.getNetwork()).networkPassphrase;
  } catch {
    passphrase = undefined; // xBull and LOBSTR cannot report their network
  }
  return walletNetworkNote(wallet.walletId, passphrase);
}

/** Disconnect and open the wallet picker again, in one tap. */
export async function switchWallet(): Promise<ConnectedWallet> {
  await disconnectWallet().catch(console.error);
  return connectWallet();
}

// ---------- staying in step with the wallet ----------

/**
 * The wallet's CURRENT address, asked without opening any window or prompt.
 * Returns undefined when this wallet can't be asked quietly, is locked, or doesn't answer.
 */
export async function quietAddress(walletId: string): Promise<string | undefined> {
  start();
  const hasXbullExtension = typeof (globalThis as { xBullSDK?: unknown }).xBullSDK !== "undefined";
  if (!canCheckQuietly(walletId, hasXbullExtension)) return undefined;
  try {
    // Varial's getAddress would otherwise call requestAccess(), which can open a prompt.
    const module = StellarWalletsKit.selectedModule as unknown as {
      getAddress(params?: { skipRequestAccess?: boolean }): Promise<{ address: string }>;
    };
    const { address } = await module.getAddress({ skipRequestAccess: true });
    return address || undefined;
  } catch {
    return undefined;
  }
}

/** Remember a switched account in the kit (saved in this browser), so a reload shows it too. */
export function rememberAddress(wallet: ConnectedWallet, address: string): ConnectedWallet {
  activeAddress.value = address;
  return { ...wallet, address };
}

/**
 * Varial only: watch for account and network changes (freighter-api WatchWalletChanges polls the
 * extension every 2 s and calls back on a change). Returns a function that stops watching.
 */
export function watchVarial(walletId: string, onEvent: (event: WatchEvent) => void): () => void {
  if (walletId !== VARIAL_ID) return () => undefined;
  const watcher = new WatchWalletChanges(2000);
  watcher.watch(onEvent);
  return () => watcher.stop();
}

/** The network the wallet reports, if it can say (Varial can; xBull and LOBSTR cannot). */
export async function walletPassphrase(): Promise<string | undefined> {
  try {
    return (await StellarWalletsKit.getNetwork()).networkPassphrase;
  } catch {
    return undefined;
  }
}

/**
 * Signer for one account, always for TESTNET. After the wallet signs, it checks the signature
 * really is from `address` (the account shown on the page). If not, nothing is returned to be
 * sent: it throws WalletAccountChangedError instead. This also covers wallets we can't ask quietly.
 */
export function signAs(address: string): SignTransaction {
  return async (xdr, opts) => {
    const signed = await StellarWalletsKit.signTransaction(xdr, {
      networkPassphrase: config.networkPassphrase,
      address: opts?.address ?? address,
    });
    if (!signedBy(signed.signedTxXdr, config.networkPassphrase, address)) {
      throw new WalletAccountChangedError();
    }
    return signed;
  };
}
