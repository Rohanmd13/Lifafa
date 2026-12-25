import { describe, expect, it } from "vitest";
import { checkTakeBack, takeBackFailureMessage, takeBackFromDryRun, takeBackMessage } from "./takeBackCheck";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "./walletSync";

const SENDER = "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE";
const OTHER = "GASKQZJVX5LT46A74MDWWI4N5PL2B6HOHJI4DDNQ4GKF6WQHLN2ELWJE";
const ok = { kind: "ok", balance: 0n } as const;
const refusal = (n: number) => ({ error: new Error(`HostError: Error(Contract, #${n})`) });

describe("who gets the Take back button", () => {
  it("only the sender's wallet reaches the dry run", () => {
    expect(checkTakeBack(true, ok, SENDER, SENDER)).toBe("dryRun");
    expect(checkTakeBack(true, ok, OTHER, SENDER)).toEqual({ kind: "notSender" });
  });
  it("wrong network first", () => {
    expect(checkTakeBack(false, ok, SENDER, SENDER)).toEqual({ kind: "wrongNetwork" });
  });
  it("another wallet is told it isn't the sender, not to set up USDC", () => {
    expect(checkTakeBack(true, { kind: "noTrustline" }, OTHER, SENDER)).toEqual({ kind: "notSender" });
  });
  it("the sender must be able to receive USDC", () => {
    expect(checkTakeBack(true, { kind: "noTrustline" }, SENDER, SENDER)).toEqual({ kind: "noTrustline" });
    expect(checkTakeBack(true, { kind: "noAccount" }, SENDER, SENDER)).toEqual({ kind: "noAccount" });
  });
});

describe("dry run result", () => {
  it("ready with the amount the contract would pay", () => {
    expect(takeBackFromDryRun({ amount: 30_000_000n })).toEqual({ kind: "ready", amount: 30_000_000n });
    expect(takeBackMessage({ kind: "ready", amount: 30_000_000n }, "3")).toContain("3 USDC was not claimed");
  });
  it("too early, already taken back, nothing left", () => {
    expect(takeBackFromDryRun(refusal(10))).toEqual({ kind: "tooEarly" });
    expect(takeBackFromDryRun(refusal(11))).toEqual({ kind: "alreadyTakenBack" });
    expect(takeBackFromDryRun(refusal(12))).toEqual({ kind: "nothingLeft" });
  });
  it("anything else is unknown, with the reason", () => {
    expect(takeBackFromDryRun({ error: new Error("network down") })).toEqual({ kind: "unknown", reason: "network down" });
  });
});

describe("failure messages", () => {
  it("cancelled in the wallet", () => {
    const err = { code: -4, message: "The user rejected this request." };
    expect(takeBackFailureMessage(err, false)).toBe("You cancelled in your wallet. Nothing was sent.");
  });
  it("wallet switched account", () => {
    expect(takeBackFailureMessage(new WalletAccountChangedError(), true)).toBe(WALLET_CHANGED_MESSAGE);
  });
  it("contract refusal just before signing", () => {
    expect(takeBackFailureMessage(refusal(11).error, false)).toMatch(/already took back/);
  });
  it("after signing it never claims nothing was sent", () => {
    expect(takeBackFailureMessage(new Error("timeout"), true)).not.toMatch(/nothing was sent/i);
    expect(takeBackFailureMessage(new Error("timeout"), true)).toMatch(/Reload the page/);
    expect(takeBackFailureMessage(new Error("offline"), false)).toMatch(/Nothing was sent/);
  });
});
