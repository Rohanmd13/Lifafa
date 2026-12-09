import { describe, expect, it } from "vitest";
import { formatUsdc, shortAddress } from "./format";

describe("formatUsdc", () => {
  it("turns contract units into USDC text (7 decimals)", () => {
    expect(formatUsdc(10_000_000n)).toBe("1");
    expect(formatUsdc(15_000_000n)).toBe("1.5");
    expect(formatUsdc(30_000_000n)).toBe("3");
    expect(formatUsdc(1n)).toBe("0.0000001");
    expect(formatUsdc(0n)).toBe("0");
    expect(formatUsdc(180_000_000n)).toBe("18");
  });
});

describe("shortAddress", () => {
  it("shortens long addresses", () => {
    expect(shortAddress("GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2")).toBe("GAENI…MYIX2");
  });
});
