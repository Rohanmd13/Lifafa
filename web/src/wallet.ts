// Classic wallets through Stellar Wallets Kit, on TESTNET only.
// Wallets offered: Freighter (now called "Varial"), xBull, LOBSTR.
// The kit only remembers the connected PUBLIC address in this browser (localStorage). No keys.
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit/sdk";
import { Networks } from "@creit.tech/stellar-wallets-kit/types";
import { VarialModule } from "@creit.tech/stellar-wallets-kit/modules/varial";
import { xBullModule } from "@creit.tech/stellar-wallets-kit/modules/xbull";
import { LobstrModule } from "@creit.tech/stellar-wallets-kit/modules/lobstr";
import { walletNetworkNote } from "./walletNotes";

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

/** Signer for the contract client: asks the connected wallet, always for TESTNET. */
export const signWithWallet: import("./lifafa").SignTransaction = (xdr, opts) =>
  StellarWalletsKit.signTransaction(xdr, {
    networkPassphrase: opts?.networkPassphrase,
    address: opts?.address,
  });
