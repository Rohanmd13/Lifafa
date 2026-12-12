import { describe, expect, it, vi } from "vitest";
import { Account, Address, Keypair, xdr } from "lifafa";
import { makePasskeyKit } from "./passkeyWallet";
import { createTempRelayer, installTempRelayer, type TempRelayerDeps } from "./tempRelayer";
import { FeePayerError, FUNDING_FAILED_MESSAGE } from "./tempFeePayer";

const fee = Keypair.random().publicKey();
// A simple contract call: (any contract).hello() with no auth entries.
const func = xdr.HostFunction.hostFunctionTypeInvokeContract(
  new xdr.InvokeContractArgs({
    contractAddress: Address.fromString("CBQHNAXSI55GX2GN6D67GK7BHVPSLJUGZQEU7WJ5LKR5PNUCGLIMAO4K").toScAddress(),
    functionName: "hello",
    args: [],
  }),
).toXDR("base64");

function fakeServer() {
  return {
    getAccount: vi.fn(async () => new Account(fee, "10")),
    prepareTransaction: vi.fn(async (tx: unknown) => tx),
    sendTransaction: vi.fn(async () => ({ status: "PENDING", hash: "abc" })),
    pollTransaction: vi.fn(async () => ({ status: "SUCCESS" })),
  };
}

function relayer(server = fakeServer(), extra: Partial<TempRelayerDeps> = {}) {
  const signAsFeePayer = vi.fn(async <T,>(tx: T) => tx);
  const r = createTempRelayer({
    getFeePayerAddress: async () => fee,
    signAsFeePayer: signAsFeePayer as never,
    server: server as never,
    syncChainTime: async () => {},
    chainNow: () => 1_000_000,
    ...extra,
  });
  return { r, server, signAsFeePayer };
}

describe("temporary relayer (fee payer pays for passkey-wallet transactions)", () => {
  it("wraps the kit's call in a tx paid by the fee payer, with a time limit from network time", async () => {
    const { r, server, signAsFeePayer } = relayer();
    expect(await r.send(func, [])).toEqual({ success: true, hash: "abc", status: "SUCCESS" });
    const tx = server.prepareTransaction.mock.calls[0][0] as unknown as {
      source: string;
      timeBounds: { maxTime: string };
      operations: { type: string }[];
    };
    expect(tx.source).toBe(fee);
    expect(tx.timeBounds.maxTime).toBe(String(1_000_000 + 120));
    expect(tx.operations[0].type).toBe("invokeHostFunction");
    expect(signAsFeePayer).toHaveBeenCalledTimes(1);
  });

  it("reports failure (never throws) when Friendbot is down", async () => {
    const { r } = relayer(fakeServer(), {
      getFeePayerAddress: async () => Promise.reject(new FeePayerError(FUNDING_FAILED_MESSAGE)),
    });
    expect(await r.send(func, [])).toEqual({ success: false, error: FUNDING_FAILED_MESSAGE });
  });

  it("reports failure when testnet refuses or the tx fails", async () => {
    const s1 = fakeServer();
    s1.sendTransaction.mockResolvedValueOnce({ status: "ERROR", hash: "x" } as never);
    expect((await relayer(s1).r.send(func, [])).success).toBe(false);
    const s2 = fakeServer();
    s2.pollTransaction.mockResolvedValueOnce({ status: "FAILED" } as never);
    expect((await relayer(s2).r.send(func, [])).success).toBe(false);
  });

  it("is plugged into the Smart Account Kit's relayer slot", () => {
    const kit = makePasskeyKit({ rpId: "lifafa.test", allowedOrigins: ["https://lifafa.test"] });
    expect((kit as unknown as { relayer: unknown }).relayer).toBeTruthy();
    const mine = createTempRelayer();
    installTempRelayer(kit, mine);
    expect((kit as unknown as { relayer: unknown }).relayer).toBe(mine);
  });
});
