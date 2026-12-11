import { describe, expect, it } from "vitest";
import { Account, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder } from "lifafa";
import { addressCheck, canCheckQuietly, signedBy, watchEventAction } from "./walletSync";

const A = Keypair.random().publicKey();
const B = Keypair.random().publicKey();
const TESTNET = Networks.TESTNET;
const MAINNET = Networks.PUBLIC;

describe("canCheckQuietly", () => {
  it("Varial and LOBSTR can be asked without a popup", () => {
    expect(canCheckQuietly("varial", false)).toBe(true);
    expect(canCheckQuietly("lobstr", false)).toBe(true);
  });
  it("xBull only with its browser extension (the web wallet opens a popup)", () => {
    expect(canCheckQuietly("xbull", true)).toBe(true);
    expect(canCheckQuietly("xbull", false)).toBe(false);
  });
  it("unknown wallets: no", () => {
    expect(canCheckQuietly("albedo", true)).toBe(false);
  });
});

describe("addressCheck", () => {
  it("same / changed / can't tell", () => {
    expect(addressCheck(A, A)).toEqual({ kind: "same" });
    expect(addressCheck(A, B)).toEqual({ kind: "changed", address: B });
    expect(addressCheck(A, "")).toEqual({ kind: "unknown" });
    expect(addressCheck(A, undefined)).toEqual({ kind: "unknown" });
    expect(addressCheck(A, "not-an-address")).toEqual({ kind: "unknown" });
  });
});

describe("watchEventAction (Varial WatchWalletChanges)", () => {
  it("first event with the same account: nothing to do", () => {
    expect(watchEventAction(A, "", { address: A, networkPassphrase: TESTNET })).toEqual({ kind: "ignore" });
  });
  it("account switched", () => {
    expect(watchEventAction(A, TESTNET, { address: B, networkPassphrase: TESTNET })).toEqual({
      kind: "addressChanged",
      address: B,
    });
  });
  it("network switched", () => {
    expect(watchEventAction(A, TESTNET, { address: A, networkPassphrase: MAINNET })).toEqual({
      kind: "networkChanged",
      networkPassphrase: MAINNET,
    });
  });
  it("locked wallet / error: ignore, don't log the person out", () => {
    expect(watchEventAction(A, TESTNET, { address: "", networkPassphrase: "", error: { code: -1 } })).toEqual({
      kind: "ignore",
    });
  });
});

describe("signedBy", () => {
  function signedXdr(signer: Keypair): string {
    const tx = new TransactionBuilder(new Account(signer.publicKey(), "1"), { fee: BASE_FEE, networkPassphrase: TESTNET })
      .addOperation(Operation.bumpSequence({ bumpTo: "5" }))
      .setTimeout(60)
      .build();
    tx.sign(signer);
    return tx.toXDR();
  }

  it("true when the shown account signed", () => {
    const kp = Keypair.random();
    expect(signedBy(signedXdr(kp), TESTNET, kp.publicKey())).toBe(true);
  });
  it("false when a different account signed", () => {
    const other = Keypair.random();
    expect(signedBy(signedXdr(other), TESTNET, A)).toBe(false);
  });
  it("false when signed for a different network", () => {
    const kp = Keypair.random();
    // Same bytes read as mainnet: the hash differs, so the testnet signature does not verify.
    expect(signedBy(signedXdr(kp), MAINNET, kp.publicKey())).toBe(false);
  });
});
