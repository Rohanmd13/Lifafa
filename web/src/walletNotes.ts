// Plain-language notes about the connected wallet's network. Pure, so it is easy to test.
import { config } from "./config";

export const LOBSTR_WALLET_ID = "lobstr";

export function walletNetworkNote(walletId: string, walletPassphrase: string | undefined): string | undefined {
  if (walletPassphrase !== undefined && walletPassphrase !== config.networkPassphrase) {
    return "Your wallet is not on Testnet. Open your wallet settings and switch the network to Testnet.";
  }
  if (walletId === LOBSTR_WALLET_ID) {
    return "LOBSTR does not say which network it signs for, and its docs do not mention Testnet. " +
      "Signing may fail here. If it does, use Freighter or xBull.";
  }
  return undefined;
}
