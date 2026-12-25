import { describe, expect, it } from "vitest";
import { checkCreateInput, DEFAULT_EXPIRY_SECONDS, EXPIRY_OPTIONS, parseUsdc } from "./createInput";

const DAY = 86_400;

describe("parseUsdc", () => {
  it("reads normal amounts", () => {
    expect(parseUsdc("1")).toBe(10_000_000n);
    expect(parseUsdc("1.5")).toBe(15_000_000n);
    expect(parseUsdc(" 0.5 ")).toBe(5_000_000n);
    expect(parseUsdc(".25")).toBe(2_500_000n);
    expect(parseUsdc("0.0000001")).toBe(1n);
    expect(parseUsdc("119.2")).toBe(1_192_000_000n);
  });
  it("rejects bad text", () => {
    for (const bad of ["", "abc", "-1", "1.", "1.23456789", "1,5", "1e3", "١"]) {
      expect(parseUsdc(bad), bad).toBeUndefined();
    }
  });
});

describe("checkCreateInput", () => {
  it("accepts a normal lifafa and computes the total", () => {
    const r = checkCreateInput("1.5", "4", DAY);
    expect(r).toEqual({
      ok: true,
      value: { amountPerShare: 15_000_000n, shareCount: 4, expirySeconds: DAY, total: 60_000_000n },
    });
  });

  it("allows 1 and 100 shares, rejects 0, 101 and decimals", () => {
    expect(checkCreateInput("1", "1", DAY).ok).toBe(true);
    expect(checkCreateInput("1", "100", DAY).ok).toBe(true);
    expect(checkCreateInput("1", "0", DAY).ok).toBe(false);
    expect(checkCreateInput("1", "101", DAY).ok).toBe(false);
    expect(checkCreateInput("1", "2.5", DAY).ok).toBe(false);
    expect(checkCreateInput("1", "", DAY).ok).toBe(false);
  });

  it("rejects a zero amount", () => {
    expect(checkCreateInput("0", "3", DAY).ok).toBe(false);
  });

  it("only allows the five expiry choices", () => {
    for (const o of EXPIRY_OPTIONS) expect(checkCreateInput("1", "1", o.seconds).ok).toBe(true);
    expect(checkCreateInput("1", "1", 123).ok).toBe(false);
    expect(DEFAULT_EXPIRY_SECONDS).toBe(DAY);
    expect(EXPIRY_OPTIONS.map((o) => o.seconds)).toEqual([300, 3600, DAY, 2 * DAY, 7 * DAY]);
  });

  it("refuses when the total is more than the wallet balance", () => {
    const r = checkCreateInput("40", "3", DAY, 1_192_000_000n); // 120 > 119.2
    expect(r).toEqual({ ok: false, error: "That needs 120 USDC, but your wallet has 119.2 USDC." });
    expect(checkCreateInput("39.7", "3", DAY, 1_192_000_000n).ok).toBe(true); // 119.1 <= 119.2
  });
});
