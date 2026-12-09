// Live check against Stellar TESTNET (needs internet). Read-only: nothing is signed or sent.
import { describe, expect, it } from "vitest";
import { contractErrorName, getLifafa } from "./lifafa";

describe("getLifafa on testnet", () => {
  it("reads lifafa #0 (the Deliverable 1 run in EVIDENCE.md)", async () => {
    const l = await getLifafa(0n);
    expect(l.sender).toBe("GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2");
    expect(l.amount_per_share).toBe(10_000_000n);
    expect(l.share_count).toBe(3);
    expect(l.claimed_count).toBe(2);
    expect(l.refunded).toBe(true);
  }, 30_000);

  it("throws NotFound for a lifafa that does not exist", async () => {
    const err = await getLifafa(999_999n).catch((e) => e);
    expect(contractErrorName(err)).toBe("NotFound");
  }, 30_000);
});
