import { afterEach, describe, expect, it, vi } from "vitest";
import { Account, Keypair, Networks, Operation, TransactionBuilder } from "lifafa";
import {
  createTempFeePayer,
  FeePayerError,
  FUNDING_FAILED_MESSAGE,
  type FeePayerOptions,
} from "./tempFeePayer";
import type { FriendbotOutcome } from "./onboarding";

const okFund = () => vi.fn(async (_address: string): Promise<FriendbotOutcome> => ({ ok: true, txHash: "h" }));

/** A fee payer with a known keypair, so the tests can look for its secret. */
function setup(extra: FeePayerOptions = {}) {
  const kp = Keypair.random();
  const fund = okFund();
  const payer = createTempFeePayer({ fund, makeKeypair: () => kp, ...extra });
  return { kp, fund, payer };
}

function txFrom(source: string, passphrase: string = Networks.TESTNET) {
  return new TransactionBuilder(new Account(source, "1"), { fee: "100", networkPassphrase: passphrase })
    .addOperation(Operation.bumpSequence({ bumpTo: "2" }))
    .setTimeout(30)
    .build();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("temporary fee payer", () => {
  it("gives a G... address and sends only that public address to Friendbot", async () => {
    const { kp, fund, payer } = setup();
    expect(await payer.getFeePayerAddress()).toBe(kp.publicKey());
    expect(fund).toHaveBeenCalledWith(kp.publicKey());
    expect(JSON.stringify(fund.mock.calls)).not.toContain(kp.secret());
  });

  it("calls Friendbot only once per session, even for quick repeat calls", async () => {
    const { fund, payer } = setup();
    const [a, b] = await Promise.all([payer.getFeePayerAddress(), payer.getFeePayerAddress()]);
    await payer.getFeePayerAddress();
    await payer.signAsFeePayer(txFrom(a));
    await payer.signAsFeePayer(txFrom(a));
    expect(a).toBe(b);
    expect(fund).toHaveBeenCalledTimes(1);
  });

  it("keeps the secret only in memory: no storage, cookies, console or network", async () => {
    const storage = () => ({ setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn(), clear: vi.fn() });
    const local = storage();
    const session = storage();
    const cookieSet = vi.fn();
    vi.stubGlobal("localStorage", local);
    vi.stubGlobal("sessionStorage", session);
    vi.stubGlobal("document", {
      get cookie() {
        return "";
      },
      set cookie(v: string) {
        cookieSet(v);
      },
    });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );

    const { kp, payer } = setup();
    const address = await payer.getFeePayerAddress();
    const signed = await payer.signAsFeePayer(txFrom(address));

    for (const s of [local, session]) for (const fn of Object.values(s)) expect(fn).not.toHaveBeenCalled();
    expect(cookieSet).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled(); // the faked Friendbot is the only way out
    for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toContain(kp.secret());
    // Nothing reachable from the fee payer object reveals the secret.
    expect(JSON.stringify(payer)).not.toContain(kp.secret());
    expect(Object.keys(payer).sort()).toEqual(["getFeePayerAddress", "signAsFeePayer"]);
    // The signature is real: the fee payer's key signed this transaction.
    expect(signed.signatures).toHaveLength(1);
    expect(kp.verify(signed.hash(), signed.signatures[0].signature())).toBe(true);
  });

  it("fails cleanly with a simple message when Friendbot says no (e.g. rate-limited)", async () => {
    const fund = vi.fn(async (): Promise<FriendbotOutcome> => ({ ok: false, reason: "Too Many Requests" }));
    const { payer } = setup({ fund });
    const err = await payer.getFeePayerAddress().catch((e) => e);
    expect(err).toBeInstanceOf(FeePayerError);
    expect(err.message).toBe(FUNDING_FAILED_MESSAGE);
    expect(err.detail).toContain("Too Many Requests");
  });

  it("fails cleanly when Friendbot can't be reached, and lets the next try call it again", async () => {
    const fund = vi
      .fn<(a: string) => Promise<FriendbotOutcome>>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ ok: true });
    const { kp, payer } = setup({ fund });
    await expect(payer.getFeePayerAddress()).rejects.toThrow(FUNDING_FAILED_MESSAGE);
    expect(await payer.getFeePayerAddress()).toBe(kp.publicKey());
    expect(fund).toHaveBeenCalledTimes(2);
  });

  it("refuses to run on any network but testnet", async () => {
    const { fund, payer } = setup({ networkPassphrase: "Public Global Stellar " + "Network ; September 2015" });
    await expect(payer.getFeePayerAddress()).rejects.toThrow("only works on Stellar testnet");
    await expect(payer.signAsFeePayer(txFrom(Keypair.random().publicKey()))).rejects.toThrow(FeePayerError);
    expect(fund).not.toHaveBeenCalled();
  });

  it("refuses to sign a transaction built for another network", async () => {
    const { payer } = setup();
    const address = await payer.getFeePayerAddress();
    const other = txFrom(address, "Some Other Network");
    await expect(payer.signAsFeePayer(other)).rejects.toThrow("only works on Stellar testnet");
    expect(other.signatures).toHaveLength(0);
  });

  it("only signs transactions where it is the fee payer (source)", async () => {
    const { payer } = setup();
    await payer.getFeePayerAddress();
    const someoneElse = txFrom(Keypair.random().publicKey());
    await expect(payer.signAsFeePayer(someoneElse)).rejects.toThrow(FeePayerError);
    expect(someoneElse.signatures).toHaveLength(0);
  });
});
