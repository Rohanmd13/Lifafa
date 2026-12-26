// Opt-in live proof of sendTx.ts on TESTNET (needs LIFAFA_LIVE_WRITE=1). A throwaway Friendbot account
// signs a harmless contract transaction (it only reads a lifafa), built exactly like create / claim /
// refund: the assembled transaction as it is. No lifafa and no USDC is touched.
import { describe, expect, it } from "vitest";
import { Client, Keypair, TransactionBuilder } from "lifafa";
import { config } from "./config";
import { fundWithFriendbot } from "./onboarding";
import { sendAndConfirm, txState } from "./sendTx";

const live = process.env.LIFAFA_LIVE_WRITE === "1";

describe.skipIf(!live)("sendAndConfirm on testnet", () => {
  it("sends a contract call once, confirms it, and finds it again by its hash", { timeout: 90_000 }, async () => {
    const key = Keypair.random();
    expect(await fundWithFriendbot(key.publicKey())).toMatchObject({ ok: true });
    const client = new Client({
      contractId: config.lifafaContractId,
      networkPassphrase: config.networkPassphrase,
      rpcUrl: config.rpcUrl,
      publicKey: key.publicKey(),
    });
    const build = async (seconds: number) => {
      const tx = await client.get_lifafa({ lifafa_id: 11n }, { timeoutInSeconds: seconds });
      const signed = TransactionBuilder.fromXDR(tx.built!.toXDR(), config.networkPassphrase);
      signed.sign(key);
      return signed;
    };
    const tx = await build(180);
    const r = await sendAndConfirm(tx.toXDR());
    console.log("confirmed on testnet:", r.hash, "fee (stroops):", r.feeStroops);
    expect(r.hash).toBe(tx.hash().toString("hex"));
    expect(r.returnValue).toBeDefined();
    expect(await txState(r.hash, 0)).toMatchObject({ kind: "confirmed" });

    // Never sent, and its time has passed: certain that it can't happen any more.
    const never = await build(180);
    const past = Math.floor(Date.now() / 1000) - 60;
    expect(await txState(never.hash().toString("hex"), past)).toEqual({ kind: "expired" });
  });
});
