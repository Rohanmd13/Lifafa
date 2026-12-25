// Live check against Stellar TESTNET (needs internet). Read-only: nothing is signed or sent.
import { describe, expect, it } from "vitest";
import { contractErrorName, getLifafa, simulateClaim, simulateCreate, simulateRefund } from "./lifafa";
import { checkCreateInput } from "./createInput";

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

describe("simulateCreate on testnet (dry run, nothing signed or sent)", () => {
  it("lifafa-dev could create a 1-share, 0.0000001 USDC lifafa for 5 minutes", async () => {
    const input = checkCreateInput("0.0000001", "1", 300);
    if (!input.ok) throw new Error(input.error);
    const nextId = await simulateCreate("GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2", input.value);
    expect(nextId).toBeGreaterThanOrEqual(1n); // lifafa #0 already exists
  }, 30_000);
});

describe("simulateClaim on testnet (dry run, nothing signed or sent)", () => {
  const SENDER_1 = "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE"; // sender of lifafa #1
  const CLAIMER_1 = "GASKQZJVX5LT46A74MDWWI4N5PL2B6HOHJI4DDNQ4GKF6WQHLN2ELWJE";

  it("the sender of lifafa #1 is refused (SenderCannotClaim)", async () => {
    const err = await simulateClaim(1n, SENDER_1).catch((e) => e);
    expect(contractErrorName(err)).toBe("SenderCannotClaim");
  }, 30_000);

  it("claimer-1 is refused on lifafa #1 because its 5 minutes are over (Expired)", async () => {
    const err = await simulateClaim(1n, CLAIMER_1).catch((e) => e);
    expect(contractErrorName(err)).toBe("Expired");
  }, 30_000);
});

describe("simulateRefund on testnet (dry run, nothing signed or sent)", () => {
  it("lifafa #0 was already taken back (AlreadyRefunded)", async () => {
    const err = await simulateRefund(0n, "GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2").catch((e) => e);
    expect(contractErrorName(err)).toBe("AlreadyRefunded");
  }, 30_000);

  it("lifafa #2 was fully claimed (NothingToRefund)", async () => {
    const err = await simulateRefund(2n, "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE").catch((e) => e);
    expect(contractErrorName(err)).toBe("NothingToRefund");
  }, 30_000);
});
