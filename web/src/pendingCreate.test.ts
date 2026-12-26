import { describe, expect, it } from "vitest";
import { parsePendingCreate } from "./pendingCreate";

describe("a create remembered on this device", () => {
  const good = { hash: "ab".repeat(32), validUntil: 1_800_000_000, total: "60000000", cover: "diwali" };
  it("reads back what was kept, without extras", () => {
    expect(parsePendingCreate(JSON.stringify({ ...good, extra: "x" }))).toEqual(good);
  });
  it("ignores anything broken", () => {
    for (const t of [null, "", "{", "[]", "1", JSON.stringify({ ...good, hash: "<b>" }), JSON.stringify({ ...good, total: "-1" }), JSON.stringify({ ...good, validUntil: "x" })]) {
      expect(parsePendingCreate(t)).toBeUndefined();
    }
  });
});
