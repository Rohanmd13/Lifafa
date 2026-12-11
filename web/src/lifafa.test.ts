import { describe, expect, it } from "vitest";
import { contractErrorName, errorText, isUserRejection } from "./lifafa";

describe("contractErrorName", () => {
  it("names contract errors", () => {
    expect(contractErrorName(new Error("HostError: Error(Contract, #5)"))).toBe("NotFound");
    expect(contractErrorName(new Error("HostError: Error(Contract, #8)"))).toBe("AlreadyClaimed");
  });

  it("returns undefined for other errors", () => {
    expect(contractErrorName(new Error("network down"))).toBeUndefined();
  });
});

describe("errorText", () => {
  it("reads Errors, strings and wallet error objects", () => {
    expect(errorText(new Error("boom"))).toBe("boom");
    expect(errorText("plain")).toBe("plain");
    expect(errorText({ code: -4, message: "The user rejected this request." })).toBe("The user rejected this request.");
  });
});

describe("isUserRejection", () => {
  it("spots a 'no' from the wallet", () => {
    expect(isUserRejection({ code: -4, message: "The user rejected this request." })).toBe(true);
    expect(isUserRejection(new Error("User declined access"))).toBe(true);
    expect(isUserRejection(new Error("tx_bad_seq"))).toBe(false);
  });
});
