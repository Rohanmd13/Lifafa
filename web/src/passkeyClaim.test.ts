import { describe, expect, it, vi } from "vitest";
import { Address, xdr } from "lifafa";
import { CLAIM_MESSAGES, createPasskeyClaimer, type PasskeyClaimDeps } from "./passkeyClaim";
import { FeePayerError, FUNDING_FAILED_MESSAGE } from "./tempFeePayer";

const WALLET = "CDO5D3KS4RMVXV6SPPPMWG75DJEHC23STJFRROGJYDLGOYCZWF3NQR77";
const HASH = "a".repeat(64);

/** An unsigned authorization entry for `address`, as the dry run returns it. */
function authFor(address: string): string {
  return new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: Address.fromString(address).toScAddress(),
        nonce: xdr.Int64.fromString("1"),
        signatureExpirationLedger: 0,
        signature: xdr.ScVal.scvVoid(),
      }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
          contractAddress: Address.fromString(WALLET).toScAddress(),
          functionName: "claim",
          args: [],
        }),
      ),
      subInvocations: [],
    }),
  }).toXDR("base64");
}

/** What the contract's refusal looks like in a dry run. */
const refusal = (n: number) => new Error(`HostError: Error(Contract, #${n})`);
const cancelError = () => Object.assign(new Error("The operation either timed out or was not allowed."), { name: "NotAllowedError" });

function setup(extra: Partial<PasskeyClaimDeps> = {}) {
  const signAuthEntry = vi.fn(async (entry: string, _o: { contextRuleIds: number[] }) => `signed:${entry.slice(0, 8)}`);
  const deps: PasskeyClaimDeps = {
    kit: () => ({ contractId: WALLET, signAuthEntry }),
    prepareClaim: vi.fn(async () => ({ func: "FUNC", auth: [authFor(WALLET)], amount: 10_000_000n })),
    relayer: { send: vi.fn(async () => ({ success: true, hash: HASH })), sendXdr: vi.fn() },
    prefund: vi.fn(async () => "GFEE"),
    claimedAmount: vi.fn(async () => 10_000_000n),
    balanceOf: vi.fn(async () => 10_000_000n),
    ...extra,
  };
  return { deps, signAuthEntry, claim: createPasskeyClaimer(deps) };
}

describe("claim with the fingerprint wallet", () => {
  it("success: fingerprint signs the wallet's approval, fee payer sends it, amount + balance shown", async () => {
    const { deps, signAuthEntry, claim } = setup();
    expect(await claim(2n)).toEqual({ ok: true, amount: 10_000_000n, txHash: HASH, balance: 10_000_000n });
    expect(deps.prepareClaim).toHaveBeenCalledWith(2n, WALLET); // the C... wallet is the claimer
    expect(signAuthEntry).toHaveBeenCalledTimes(1);
    expect(signAuthEntry.mock.calls[0][1]).toEqual({ contextRuleIds: [0] });
    expect(deps.relayer.send).toHaveBeenCalledWith("FUNC", [expect.stringMatching(/^signed:/)]);
  });

  it("only the wallet's own approval is signed; anything else is passed through", async () => {
    const other = authFor("CBQHNAXSI55GX2GN6D67GK7BHVPSLJUGZQEU7WJ5LKR5PNUCGLIMAO4K");
    const { deps, signAuthEntry, claim } = setup({
      prepareClaim: async () => ({ func: "FUNC", auth: [other, authFor(WALLET)], amount: 1n }),
    });
    await claim(2n);
    expect(signAuthEntry).toHaveBeenCalledTimes(1);
    expect((deps.relayer.send as ReturnType<typeof vi.fn>).mock.calls[0][1][0]).toBe(other);
  });

  it("already claimed by this wallet: said before any fingerprint prompt", async () => {
    const { signAuthEntry, claim } = setup({ prepareClaim: async () => Promise.reject(refusal(8)) });
    expect(await claim(2n)).toEqual({ ok: false, problem: "alreadyClaimed", message: CLAIM_MESSAGES.alreadyClaimed });
    expect(signAuthEntry).not.toHaveBeenCalled();
  });

  it("lifafa empty (#7) or expired (#6): 'empty or has expired'", async () => {
    for (const n of [6, 7]) {
      const { claim } = setup({ prepareClaim: async () => Promise.reject(refusal(n)) });
      expect(await claim(2n)).toMatchObject({ ok: false, problem: "closed", message: CLAIM_MESSAGES.closed });
    }
  });

  it("fingerprint cancelled: nothing sent", async () => {
    const { deps, signAuthEntry, claim } = setup();
    signAuthEntry.mockRejectedValueOnce(cancelError());
    expect(await claim(2n)).toMatchObject({ ok: false, problem: "cancelled", message: CLAIM_MESSAGES.cancelled, errorName: "NotAllowedError" });
    expect(deps.relayer.send).not.toHaveBeenCalled();
  });

  it("says who paid the fee (sponsor, or the TESTNET-only backup)", async () => {
    const relayer = { send: vi.fn(async () => ({ success: true, hash: HASH })), sendXdr: vi.fn(), lastPaidBy: "testnetBackup" as const, lastWhy: "Channels: POOL_CAPACITY" };
    const { claim } = setup({ relayer });
    expect(await claim(2n)).toMatchObject({ ok: true, paidBy: "testnetBackup", why: "Channels: POOL_CAPACITY" });
  });

  it("fingerprint failed very fast (blocked browser): the outcome carries the prompt time", async () => {
    const { signAuthEntry, claim } = setup({ promptMs: () => 30 });
    signAuthEntry.mockRejectedValueOnce(cancelError());
    expect(await claim(2n)).toMatchObject({ ok: false, problem: "cancelled", errorName: "NotAllowedError", promptMs: 30 });
  });

  it("fee payer failure (Friendbot down): 'couldn't get free test XLM'", async () => {
    const { claim } = setup({
      prefund: async () => Promise.reject(new FeePayerError(FUNDING_FAILED_MESSAGE)),
      relayer: { send: async () => ({ success: false, error: FUNDING_FAILED_MESSAGE }), sendXdr: vi.fn() },
    });
    expect(await claim(2n)).toMatchObject({ ok: false, problem: "funding", message: FUNDING_FAILED_MESSAGE });
  });

  it("network failure during the dry run or the send: 'check your internet'", async () => {
    const a = setup({ prepareClaim: async () => Promise.reject(new TypeError("Failed to fetch")) });
    expect(await a.claim(2n)).toMatchObject({ ok: false, problem: "network" });
    const b = setup({ relayer: { send: async () => ({ success: false, error: "Failed to fetch" }), sendXdr: vi.fn() } });
    expect(await b.claim(2n)).toMatchObject({ ok: false, problem: "network" });
  });

  it("claim rejected by the contract (e.g. NotFound #5) → 'didn't accept this claim'", async () => {
    const { claim } = setup({ prepareClaim: async () => Promise.reject(refusal(5)) });
    expect(await claim(2n)).toMatchObject({ ok: false, problem: "rejected", message: CLAIM_MESSAGES.rejected });
  });

  it("refused at send time (someone took the last share meanwhile): a fresh dry run explains why", async () => {
    const prepareClaim = vi
      .fn()
      .mockResolvedValueOnce({ func: "FUNC", auth: [authFor(WALLET)], amount: 1n })
      .mockRejectedValueOnce(refusal(7));
    const { claim } = setup({
      prepareClaim,
      relayer: { send: async () => ({ success: false, error: "transaction FAILED" }), sendXdr: vi.fn() },
    });
    expect(await claim(2n)).toMatchObject({ ok: false, problem: "closed" });
  });

  it("no wallet open: asks to open it first", async () => {
    const { claim } = setup({ kit: () => ({ contractId: undefined, signAuthEntry: vi.fn() }) });
    expect(await claim(2n)).toMatchObject({ ok: false, problem: "notConnected" });
  });

  it("messages are simple words, never raw errors", () => {
    for (const m of Object.values(CLAIM_MESSAGES)) expect(m).not.toMatch(/Error\(|HostError|#\d/);
  });
});
