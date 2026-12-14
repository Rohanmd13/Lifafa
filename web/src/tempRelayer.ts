// =====================================================================================
// TESTNET-ONLY BACKUP (since step 7B): used only when the sponsor, OZ Stellar Channels, fails.
// feeSponsor.ts tries Channels first. Friendbot test XLM does not exist on mainnet.
// =====================================================================================
//
// The Smart Account Kit sends passkey-wallet transactions to a "relayer": a service that
// wraps them in a normal Stellar transaction and pays the fee. The real one is OZ Channels
// (channelsRelayer.ts). When it fails, this file plays the relayer as a testnet backup, inside the browser: it wraps the kit's call in a
// transaction paid by the temporary fee payer (tempFeePayer.ts) and sends it to testnet RPC.
//
// Before mainnet: delete this file and tempFeePayer.ts, and make getPasskeyRelayer() (feeSponsor.ts)
// use Channels only.
//
// Only public data passes through here (the call and its signed authorizations).
// The fee payer's secret never leaves tempFeePayer.ts.

import { BASE_FEE, Operation, rpc, TransactionBuilder, xdr } from "lifafa";
import { chainNow, syncChainTime } from "./chainTime";
import { config } from "./config";
import { getFeePayerAddress, signAsFeePayer } from "./tempFeePayer";

/** Seconds a transaction stays valid, counted on the NETWORK's clock (a PC clock can be off). */
const TX_WINDOW_SECONDS = 120;

/** Same shape as the kit's RelayerClient result. */
export interface RelayerResponse {
  success: boolean;
  hash?: string;
  status?: string;
  error?: string;
}

/** The two methods the kit calls on its relayer. */
export interface KitRelayer {
  send(func: string, auth: string[]): Promise<RelayerResponse>;
  sendXdr(transaction: unknown): Promise<RelayerResponse>;
}

export interface TempRelayerDeps {
  getFeePayerAddress: () => Promise<string>;
  signAsFeePayer: typeof signAsFeePayer;
  server: Pick<rpc.Server, "getAccount" | "prepareTransaction" | "sendTransaction" | "pollTransaction">;
  syncChainTime: () => Promise<void>;
  chainNow: () => number;
}

export function createTempRelayer(deps: Partial<TempRelayerDeps> = {}): KitRelayer {
  const d: TempRelayerDeps = {
    getFeePayerAddress,
    signAsFeePayer,
    server: new rpc.Server(config.rpcUrl),
    syncChainTime,
    chainNow,
    ...deps,
  };

  return {
    async send(func, auth) {
      try {
        const source = await d.getFeePayerAddress();
        await d.syncChainTime().catch(() => undefined); // fall back to this device's clock
        const account = await d.server.getAccount(source);
        const tx = new TransactionBuilder(account, {
          fee: BASE_FEE,
          networkPassphrase: config.networkPassphrase,
        })
          .addOperation(
            Operation.invokeHostFunction({
              func: xdr.HostFunction.fromXDR(func, "base64"),
              auth: auth.map((a) => xdr.SorobanAuthorizationEntry.fromXDR(a, "base64")),
            }),
          )
          .setTimebounds(0, d.chainNow() + TX_WINDOW_SECONDS)
          .build();
        // Simulate to add resource fees. The signed authorizations from the kit are kept as they are.
        const prepared = await d.server.prepareTransaction(tx);
        await d.signAsFeePayer(prepared);
        const sent = await d.server.sendTransaction(prepared);
        if (sent.status !== "PENDING" && sent.status !== "DUPLICATE") {
          const code = sent.errorResult?.result().switch().name ?? sent.status;
          return { success: false, hash: sent.hash, error: `testnet refused the transaction (${code})` };
        }
        // Wait here until it is final, so the kit finds it straight away.
        const done = await d.server.pollTransaction(sent.hash, { attempts: 30 });
        if (done.status !== "SUCCESS") {
          return { success: false, hash: sent.hash, error: `transaction ${done.status}` };
        }
        return { success: true, hash: sent.hash, status: done.status };
      } catch (e) {
        return { success: false, error: e instanceof Error ? e.message : String(e) };
      }
    },

    async sendXdr() {
      // Only used for wallets made with a custom deployer key, which Lifafa never uses.
      return { success: false, error: "not supported by the temporary fee payer" };
    },
  };
}

/** Put the temporary relayer into a Smart Account Kit (it reads `kit.relayer` on every send). */
export function installTempRelayer(kit: object, relayer: KitRelayer = createTempRelayer()): void {
  Object.defineProperty(kit, "relayer", { value: relayer, writable: true, configurable: true });
}
