import { describe, expect, it } from "vitest";
import { TxDidNotHappenError } from "./sendTx";
import { WalletAccountChangedError } from "./walletSync";
import { checkBeforeDryRun, claimerMessage, claimFailureMessage, statusFromDryRun } from "./claimerCheck";

const SENDER = "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE";
const CLAIMER = "GASKQZJVX5LT46A74MDWWI4N5PL2B6HOHJI4DDNQ4GKF6WQHLN2ELWJE";
const ok = { kind: "ok", balance: 0n } as const;

describe("checkBeforeDryRun (order matters)", () => {
  it("1. account must exist on testnet", () => {
    expect(checkBeforeDryRun(true, { kind: "noAccount" }, CLAIMER, SENDER)).toEqual({ kind: "noAccount" });
  });
  it("2. then a USDC trustline", () => {
    expect(checkBeforeDryRun(true, { kind: "noTrustline" }, CLAIMER, SENDER)).toEqual({ kind: "noTrustline" });
  });
  it("3. then: the sender can't claim", () => {
    expect(checkBeforeDryRun(true, ok, SENDER, SENDER)).toEqual({ kind: "isSender" });
  });
  it("4. otherwise a dry run is needed (0 USDC balance is fine)", () => {
    expect(checkBeforeDryRun(true, ok, CLAIMER, SENDER)).toBe("dryRun");
  });
  it("a wallet on the wrong network is stopped first", () => {
    expect(checkBeforeDryRun(false, { kind: "noAccount" }, CLAIMER, SENDER)).toEqual({ kind: "wrongNetwork" });
  });
});

describe("statusFromDryRun", () => {
  it("ready with the amount", () => {
    expect(statusFromDryRun({ amount: 10_000_000n })).toEqual({ kind: "ready", amount: 10_000_000n });
  });
  it("names the contract's refusals", () => {
    const err = (n: number) => ({ error: new Error(`HostError: Error(Contract, #${n})`) });
    expect(statusFromDryRun(err(8))).toEqual({ kind: "alreadyClaimed" });
    expect(statusFromDryRun(err(9))).toEqual({ kind: "isSender" });
    expect(statusFromDryRun(err(6))).toEqual({ kind: "closedMeanwhile" });
    expect(statusFromDryRun(err(7))).toEqual({ kind: "closedMeanwhile" });
  });
  it("anything else is unknown, with the reason", () => {
    expect(statusFromDryRun({ error: new Error("network down") })).toEqual({ kind: "unknown", reason: "network down" });
  });
});

describe("claimerMessage", () => {
  it("has a clear sentence for each case", () => {
    expect(claimerMessage({ kind: "alreadyClaimed" }, "1")).toBe("You already claimed your share of this lifafa.");
    expect(claimerMessage({ kind: "ready", amount: 10_000_000n }, "1")).toBe("You can claim 1 USDC.");
    expect(claimerMessage({ kind: "isSender" }, "1")).toMatch(/You sent this lifafa/);
    expect(claimerMessage({ kind: "noTrustline" }, "1")).toMatch(/trustline/);
    expect(claimerMessage({ kind: "noAccount" }, "1")).toMatch(/test XLM/);
  });
});

describe("claimFailureMessage", () => {
  const err = (n: number) => new Error(`HostError: Error(Contract, #${n})`);
  it("explains each refusal and always says nothing was sent", () => {
    expect(claimFailureMessage({ code: -4, message: "The user rejected this request." })).toBe(
      "You cancelled in your wallet. Nothing was sent.",
    );
    expect(claimFailureMessage(err(7))).toBe("Someone took the last share just before you. Nothing was sent.");
    expect(claimFailureMessage(err(8))).toMatch(/already claimed/);
    expect(claimFailureMessage(err(6))).toMatch(/closed just before/);
    expect(claimFailureMessage(err(9))).toMatch(/You sent this lifafa/);
    expect(claimFailureMessage(new WalletAccountChangedError())).toMatch(/different account or network, so nothing was signed/);
    expect(claimFailureMessage(new Error("timeout"))).toBe("Could not claim. Nothing was sent. Please try again. (timeout)");
  });
  it("after signing it never says nothing was sent", () => {
    for (const e of [new Error("timeout"), new Error("User rejected"), err(8), new TxDidNotHappenError("It took too long, so it expired.")]) {
      expect(claimFailureMessage(e, true)).not.toMatch(/nothing was sent/i);
    }
    expect(claimFailureMessage(new Error("timeout"), true)).toMatch(/Reload the page/);
  });
});
