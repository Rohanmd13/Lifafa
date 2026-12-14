// STEP 7B, OPT-IN live test that WRITES to Stellar TESTNET: a classic (G...) wallet claims through the
// app's real claimLifafa(), with the fee sponsor (OZ Channels testnet) on, or "broken" (a wrong key, so
// Channels refuses; the page explains, the wallet signs a normal claim once more and the claimer pays).
// Uses a local testnet CLI identity as the "wallet" (its secret only in an env variable, never in a file).
// Needs the testnet Channels key in web/.env.local (VITE_CHANNELS_API_KEY) for SPONSOR=on.
// Run in PowerShell from the web folder, e.g.:
//   $env:LIFAFA_LIVE_WRITE="1"; $env:LIFAFA_ID="7"; $env:SPONSOR="on"; $env:CLAIMER_SECRET=(stellar keys show claimer-1)
//   npx vitest run src/classicSponsor.testnet.test.ts
//   Remove-Item Env:LIFAFA_LIVE_WRITE, Env:LIFAFA_ID, Env:SPONSOR, Env:CLAIMER_SECRET
import { describe, expect, it } from "vitest";
import { contract, Keypair } from "lifafa";
import { syncChainTime } from "./chainTime";
import { config } from "./config";
import { createChannelsRelayer } from "./channelsRelayer";
import { formatXlm } from "./feeSponsor";
import { claimLifafa, getLifafa } from "./lifafa";

const proc = (globalThis as { process?: { env: Record<string, string | undefined>; cwd(): string } }).process;
const e = proc?.env ?? {};
const live = e.LIFAFA_LIVE_WRITE === "1";

describe.skipIf(!live)("Step 7B: classic wallet claim via the app's claimLifafa (writes to testnet)", () => {
  it("claims one share; sponsor on → sponsor pays (1 signature); broken → explained 2nd signature, claimer pays", async () => {
    const mode = e.SPONSOR;
    if (mode !== "on" && mode !== "broken") throw new Error('Set SPONSOR to "on" or "broken".');
    if (!e.LIFAFA_ID || !e.CLAIMER_SECRET) throw new Error("Set LIFAFA_ID and CLAIMER_SECRET.");
    const { loadEnv } = await import("vite");
    const key = mode === "on" ? loadEnv("development", proc!.cwd(), "VITE_").VITE_CHANNELS_API_KEY ?? "" : "wrong-key-on-purpose";
    if (!key) throw new Error("VITE_CHANNELS_API_KEY missing in web/.env.local");

    const kp = Keypair.fromSecret(e.CLAIMER_SECRET.trim());
    const signer = contract.basicNodeSigner(kp, config.networkPassphrase);
    let signatures = 0;
    const signTransaction: contract.SignTransaction = async (xdr, opts) => {
      signatures += 1;
      return signer.signTransaction(xdr, opts);
    };

    await syncChainTime();
    const id = BigInt(e.LIFAFA_ID);
    const before = await getLifafa(id);
    const explained: string[] = [];
    const r = await claimLifafa(id, kp.publicKey(), signTransaction, undefined, createChannelsRelayer({ apiKey: key }), (why) => {
      explained.push(why);
      expect(signatures).toBe(1); // the reason comes BEFORE the second signature
    });
    console.log(
      `classic claim (${mode}) by ${kp.publicKey()}: ${config.explorerUrl}/tx/${r.txHash}\n` +
        `  amount ${r.amount}; paid by ${r.paidBy}${r.feeStroops !== undefined ? ` ${formatXlm(r.feeStroops)} XLM` : ""}${r.why ? ` (${r.why})` : ""}`,
    );
    expect(signatures).toBe(mode === "on" ? 1 : 2);
    expect(explained).toHaveLength(mode === "on" ? 0 : 1);
    expect(r.amount).toBe(10_000_000n);
    expect(r.paidBy).toBe(mode === "on" ? "sponsor" : "you");
    expect((await getLifafa(id)).claimed_count).toBe(before.claimed_count + 1);
  }, 180_000);
});
