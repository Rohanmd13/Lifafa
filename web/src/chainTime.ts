// The network's clock. A phone's clock can be minutes off, but the contract uses ledger time,
// so the claim page counts down against the latest ledger's close time instead.
import { rpc } from "lifafa";
import { config } from "./config";

let offsetSeconds = 0; // network time minus this device's time

/** Ask Stellar RPC for the latest ledger time and remember how far off this device is. */
export async function syncChainTime(): Promise<void> {
  const latest = await new rpc.Server(config.rpcUrl).getLatestLedger();
  const chainNow = Number(latest.closeTime);
  if (Number.isFinite(chainNow) && chainNow > 0) {
    offsetSeconds = chainNow - Math.floor(Date.now() / 1000);
  }
}

/** Current time on the network (unix seconds), using the last sync. */
export function chainNow(): number {
  return Math.floor(Date.now() / 1000) + offsetSeconds;
}
