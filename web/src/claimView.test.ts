import { describe, expect, it } from "vitest";
import { claimView, formatTimeLeft } from "./claimView";
import type { Lifafa } from "./lifafa";

const EXPIRES = 1_000_000;
const base: Lifafa = {
  sender: "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE",
  amount_per_share: 10_000_000n,
  share_count: 3,
  claimed_count: 1,
  expires_at: BigInt(EXPIRES),
  refunded: false,
};

describe("claimView", () => {
  it("open while time and shares are left", () => {
    expect(claimView(base, EXPIRES - 60)).toEqual({ kind: "open", sharesLeft: 2, secondsLeft: 60 });
  });

  it("expired exactly at expires_at (contract uses >=)", () => {
    expect(claimView(base, EXPIRES - 1).kind).toBe("open");
    expect(claimView(base, EXPIRES)).toEqual({ kind: "expired", sharesLeft: 2 });
  });

  it("all claimed, before or after expiry", () => {
    const full = { ...base, claimed_count: 3 };
    expect(claimView(full, EXPIRES - 60)).toEqual({ kind: "allClaimed" });
    expect(claimView(full, EXPIRES + 60)).toEqual({ kind: "allClaimed" });
  });

  it("taken back wins over everything", () => {
    expect(claimView({ ...base, refunded: true }, EXPIRES + 60)).toEqual({ kind: "takenBack" });
  });
});

describe("formatTimeLeft", () => {
  it("formats short and long durations", () => {
    expect(formatTimeLeft(45)).toBe("45s");
    expect(formatTimeLeft(725)).toBe("12m 5s");
    expect(formatTimeLeft(15_120)).toBe("4h 12m");
    expect(formatTimeLeft(90_061)).toBe("1d 1h");
    expect(formatTimeLeft(-5)).toBe("0s");
  });
});
