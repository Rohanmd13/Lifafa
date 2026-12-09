import { describe, expect, it } from "vitest";
import { usdcStatusFrom } from "./usdc";

describe("usdcStatusFrom", () => {
  it("no account on testnet", () => {
    expect(usdcStatusFrom(false, undefined)).toEqual({ kind: "noAccount" });
  });
  it("account without USDC trustline", () => {
    expect(usdcStatusFrom(true, undefined)).toEqual({ kind: "noTrustline" });
  });
  it("account with trustline (even 0 balance)", () => {
    expect(usdcStatusFrom(true, 0n)).toEqual({ kind: "ok", balance: 0n });
    expect(usdcStatusFrom(true, 180_000_000n)).toEqual({ kind: "ok", balance: 180_000_000n });
  });
});
