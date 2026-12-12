// OPT-IN live test that WRITES to Stellar TESTNET (Friendbot funds a throwaway fee payer).
// Skipped unless LIFAFA_LIVE_WRITE=1. Run it in PowerShell with:
//   $env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/tempFeePayer.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
// The throwaway key exists only in memory for this test run; it is never saved or printed.
import { describe, expect, it } from "vitest";
import { Operation, rpc, TransactionBuilder } from "lifafa";
import { chainNow, syncChainTime } from "./chainTime";
import { config } from "./config";
import { getFeePayerAddress, signAsFeePayer } from "./tempFeePayer";

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const live = env?.LIFAFA_LIVE_WRITE === "1";

describe.skipIf(!live)("temporary fee payer on testnet (writes)", () => {
  it("Friendbot funds it once, and it can pay for a real transaction", async () => {
    const server = new rpc.Server(config.rpcUrl);

    const address = await getFeePayerAddress();
    expect(address).toMatch(/^G[A-Z2-7]{55}$/);
    expect(await getFeePayerAddress()).toBe(address); // second call: same account, no new Friendbot call

    // Pay for a harmless transaction (bump own sequence number) to prove the signature works.
    // Time limit from the network's clock, not this computer's (a PC clock can be a minute off).
    await syncChainTime();
    const account = await server.getAccount(address);
    const tx = new TransactionBuilder(account, { fee: "1000", networkPassphrase: config.networkPassphrase })
      .addOperation(Operation.bumpSequence({ bumpTo: "0" }))
      .setTimebounds(0, chainNow() + 120)
      .build();
    await signAsFeePayer(tx);
    const sent = await server.sendTransaction(tx);
    if (sent.status !== "PENDING") console.log("send failed:", sent.errorResult?.result().switch().name);
    expect(sent.status).toBe("PENDING");
    const done = await server.pollTransaction(sent.hash, { attempts: 20 });
    expect(done.status).toBe("SUCCESS");

    console.log(`fee payer ${config.explorerUrl}/account/${address}\n  paid tx ${config.explorerUrl}/tx/${sent.hash}`);
  }, 120_000);
});
