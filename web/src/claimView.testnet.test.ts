// Live read-only checks against Stellar TESTNET (needs internet).
import { describe, expect, it } from "vitest";
import { chainNow, syncChainTime } from "./chainTime";
import { claimView } from "./claimView";
import { getLifafa } from "./lifafa";

describe("claim view on testnet", () => {
  it("network time is close to this computer's time", async () => {
    await syncChainTime();
    expect(Math.abs(chainNow() - Date.now() / 1000)).toBeLessThan(300);
  }, 30_000);

  it("lifafa #0 (Deliverable 1 run) shows as taken back", async () => {
    await syncChainTime();
    expect(claimView(await getLifafa(0n), chainNow())).toEqual({ kind: "takenBack" });
  }, 30_000);

  it("lifafa #1 (first web create, 5-minute expiry) shows as expired with 3 left", async () => {
    await syncChainTime();
    const view = claimView(await getLifafa(1n), chainNow());
    // Expired with 3 shares left, unless the sender has taken it back since.
    expect([JSON.stringify({ kind: "expired", sharesLeft: 3 }), JSON.stringify({ kind: "takenBack" })])
      .toContain(JSON.stringify(view));
  }, 30_000);
});
