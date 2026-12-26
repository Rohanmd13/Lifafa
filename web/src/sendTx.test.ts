import { describe, expect, it, vi } from "vitest";
import { Account, Keypair, Networks, Operation, TransactionBuilder } from "lifafa";
import { sendAndConfirm, TxDidNotHappenError, TxNotConfirmedError, txState, type TxServer } from "./sendTx";

const END = 2_000_000;
function signed(maxTime = END): { xdr: string; hash: string } {
  const key = Keypair.random(); // made for this test, never funded
  const tx = new TransactionBuilder(new Account(key.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.bumpSequence({ bumpTo: "2" }))
    .setTimebounds(0, maxTime)
    .build();
  tx.sign(key);
  return { xdr: tx.toXDR(), hash: tx.hash().toString("hex") };
}
const fee = { feeCharged: () => ({ toString: () => "123" }) };
const notFound = (latest: number, oldest = 0) => ({ status: "NOT_FOUND", latestLedgerCloseTime: latest, oldestLedgerCloseTime: oldest });
const success = { status: "SUCCESS", resultXdr: fee, returnValue: undefined };
/** A fake network: each getTransaction call gets the next answer (the last one repeats). */
function network(send: () => unknown, answers: unknown[]) {
  let i = 0;
  const s = {
    sendTransaction: vi.fn(async () => send()),
    getTransaction: vi.fn(async () => {
      const a = answers[Math.min(i++, answers.length - 1)];
      if (a instanceof Error) throw a;
      return a;
    }),
  };
  return s as typeof s & TxServer;
}
const quick = { sleep: async () => undefined };
const pending = () => ({ status: "PENDING" });

describe("sendAndConfirm", () => {
  it("sends once and waits until it is confirmed", async () => {
    const t = signed();
    const s = network(pending, [notFound(END - 60), notFound(END - 55), success]);
    const beforeSend = vi.fn(() => expect(s.sendTransaction).not.toHaveBeenCalled());
    const r = await sendAndConfirm(t.xdr, { server: s, beforeSend, ...quick });
    expect(r).toMatchObject({ hash: t.hash, feeStroops: 123n });
    expect(beforeSend).toHaveBeenCalledWith(t.hash, END); // remembered before it leaves
    expect(s.sendTransaction).toHaveBeenCalledTimes(1);
  });

  it("connection lost while sending and checking: still finds it, never sends twice", async () => {
    const s = network(() => { throw new Error("Failed to fetch"); }, [new Error("offline"), notFound(END - 5), success]);
    await expect(sendAndConfirm(signed().xdr, { server: s, ...quick })).resolves.toMatchObject({ feeStroops: 123n });
    expect(s.sendTransaction).toHaveBeenCalledTimes(1);
  });

  it("refused, failed or expired: certain that nothing happened", async () => {
    for (const s of [
      network(() => ({ status: "TRY_AGAIN_LATER" }), [notFound(1)]),
      network(pending, [{ status: "FAILED" }]),
      network(pending, [notFound(END), notFound(END + 1)]),
    ]) {
      await expect(sendAndConfirm(signed().xdr, { server: s, ...quick })).rejects.toBeInstanceOf(TxDidNotHappenError);
    }
  });

  it("no ending found: says so, with the hash to check, instead of guessing", async () => {
    const t = signed();
    const e = await sendAndConfirm(t.xdr, { server: network(pending, [notFound(END - 60)]), maxWaitMs: 6000, ...quick }).catch((x) => x);
    expect(e).toBeInstanceOf(TxNotConfirmedError);
    expect(e).toMatchObject({ hash: t.hash, validUntil: END });
  });

  it("refuses a transaction that never expires", async () => {
    const s = network(pending, [success]);
    await expect(sendAndConfirm(signed(0).xdr, { server: s, ...quick })).rejects.toThrow(/end time/);
    expect(s.sendTransaction).not.toHaveBeenCalled();
  });
});

describe("txState", () => {
  it("does not call it expired when the network no longer remembers that time", async () => {
    expect(await txState("ab", END, network(pending, [notFound(END + 900_000, END + 100)]))).toEqual({ kind: "unknown" });
  });
});
