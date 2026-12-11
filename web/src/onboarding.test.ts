import { describe, expect, it } from "vitest";
import { Account, Keypair, Networks, TransactionBuilder } from "lifafa";
import { buildTrustlineTx, friendbotOutcome } from "./onboarding";

describe("friendbotOutcome", () => {
  it("success (new or existing account)", () => {
    expect(friendbotOutcome(200, { successful: true, hash: "abc" })).toEqual({ ok: true, txHash: "abc" });
  });
  it("older Friendbot 'already exists' counts as success", () => {
    expect(friendbotOutcome(400, { extras: { result_codes: { operations: ["op_already_exists"] } } })).toEqual({
      ok: true,
    });
  });
  it("errors carry Friendbot's reason", () => {
    const bad = {
      status: 400,
      detail: "The request you sent was invalid in some way.",
      extras: { invalid_field: "addr", reason: "invalid address: must be a valid G or C address" },
    };
    expect(friendbotOutcome(400, bad)).toEqual({
      ok: false,
      reason: "The request you sent was invalid in some way. invalid address: must be a valid G or C address",
    });
    expect(friendbotOutcome(502, undefined)).toEqual({ ok: false, reason: "Friendbot answered 502" });
  });
});

describe("buildTrustlineTx", () => {
  it("is one changeTrust for Circle test USDC, on testnet, from the claimer", () => {
    const address = Keypair.random().publicKey(); // public key only
    const tx = buildTrustlineTx(new Account(address, "100"));
    const again = TransactionBuilder.fromXDR(tx.toXDR(), Networks.TESTNET);

    expect(tx.networkPassphrase).toBe(Networks.TESTNET);
    expect(tx.source).toBe(address);
    expect(tx.sequence).toBe("101");
    expect(tx.operations).toHaveLength(1);
    const op = tx.operations[0];
    expect(op.type).toBe("changeTrust");
    if (op.type !== "changeTrust") throw new Error("wrong op");
    expect("code" in op.line && op.line.code).toBe("USDC");
    expect("issuer" in op.line && op.line.issuer).toBe("GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
    expect(again.toXDR()).toBe(tx.toXDR());
  });
});
