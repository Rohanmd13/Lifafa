// OPT-IN live test that WRITES to Stellar TESTNET (creates a throwaway account).
// Skipped unless LIFAFA_LIVE_WRITE=1. Run it in PowerShell with:
//   $env:LIFAFA_LIVE_WRITE = "1"; npx vitest run src/onboarding.testnet.test.ts; Remove-Item Env:LIFAFA_LIVE_WRITE
// The throwaway key exists only in memory for this test run; it is never saved or printed.
import { describe, expect, it } from "vitest";
import { Keypair, TransactionBuilder } from "lifafa";
import { config } from "./config";
import type { SignTransaction } from "./lifafa";
import { addUsdcTrustline, fundWithFriendbot } from "./onboarding";
import { getUsdcStatus } from "./usdc";

// Read the env var without needing Node's type definitions in this browser app.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const live = env?.LIFAFA_LIVE_WRITE === "1";

describe.skipIf(!live)("onboarding on testnet (writes)", () => {
  it("new account: noAccount -> Friendbot -> noTrustline -> trustline -> ok (0 USDC)", async () => {
    const kp = Keypair.random();
    const address = kp.publicKey();
    const signer: SignTransaction = async (xdr) => {
      const tx = TransactionBuilder.fromXDR(xdr, config.networkPassphrase);
      tx.sign(kp);
      return { signedTxXdr: tx.toXDR(), signerAddress: address };
    };

    expect(await getUsdcStatus(address)).toEqual({ kind: "noAccount" });

    const funded = await fundWithFriendbot(address);
    expect(funded.ok).toBe(true);
    expect(await getUsdcStatus(address)).toEqual({ kind: "noTrustline" });

    let signedCalled = false;
    const hash = await addUsdcTrustline(address, signer, () => (signedCalled = true));
    expect(signedCalled).toBe(true);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await getUsdcStatus(address)).toEqual({ kind: "ok", balance: 0n });

    console.log(`throwaway account ${address}\n  trustline tx ${config.explorerUrl}/tx/${hash}`);
  }, 120_000);
});
