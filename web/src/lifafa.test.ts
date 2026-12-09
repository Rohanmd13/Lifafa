import { describe, expect, it } from "vitest";
import { contractErrorName } from "./lifafa";

describe("contractErrorName", () => {
  it("names contract errors", () => {
    expect(contractErrorName(new Error("HostError: Error(Contract, #5)"))).toBe("NotFound");
    expect(contractErrorName(new Error("HostError: Error(Contract, #8)"))).toBe("AlreadyClaimed");
  });

  it("returns undefined for other errors", () => {
    expect(contractErrorName(new Error("network down"))).toBeUndefined();
  });
});
