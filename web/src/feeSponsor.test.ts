import { describe, expect, it, vi } from "vitest";
import { createChannelsRelayer } from "./channelsRelayer";
import {
  createPasskeyRelayer,
  feeDebugText,
  feeLine,
  formatXlm,
  secondSignatureMessage,
  sponsorReason,
  makeSponsor,
  sponsorSwitchedOff,
  submitClassic,
} from "./feeSponsor";
import { sponsoredTimeout } from "./lifafa";
import type { KitRelayer } from "./tempRelayer";

const SPONSORED = "a".repeat(64);
const SELF = "b".repeat(64);
const BACKUP = "c".repeat(64);

/** A Channels client talking to a fake server that answers with `status` + `body`. */
function channelsAnswering(status: number, body: unknown) {
  const fetchFn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  return { relayer: createChannelsRelayer({ apiKey: "test-key", fetchFn }), fetchFn };
}
const channelsError = (code: string, status = 400) =>
  channelsAnswering(status, { success: false, data: { code, details: {} }, error: `${code} message` });

describe("classic wallets: sponsor first, else the user pays (after a second, explained signature)", () => {
  it("sponsored: Channels fee-bumps the signed tx; nothing is sent normally", async () => {
    const { relayer, fetchFn } = channelsAnswering(200, { success: true, data: { hash: SPONSORED, status: "confirmed" } });
    const sendSelf = vi.fn(async () => SELF);
    expect(await submitClassic({ signedXdr: "SIGNED", sponsor: relayer, sendSelf })).toEqual({ hash: SPONSORED, paidBy: "sponsor" });
    expect(sendSelf).not.toHaveBeenCalled();
    const init = (fetchFn.mock.calls[0] as unknown as [unknown, RequestInit])[1];
    expect(JSON.parse(String(init.body))).toEqual({ params: { xdr: "SIGNED" } });
  });

  it("key missing: sent normally, user pays", async () => {
    const sendSelf = vi.fn(async () => SELF);
    expect(await submitClassic({ signedXdr: "SIGNED", sponsor: null, sendSelf })).toEqual({ hash: SELF, paidBy: "you", why: "no sponsor key" });
    expect(sendSelf).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["FEE_LIMIT_EXCEEDED", 429],
    ["POOL_CAPACITY", 503],
    ["SIMULATION_FAILED", 400],
    ["TIMEBOUNDS_TOO_FAR", 400],
    ["UNAUTHORIZED", 401],
  ])("Channels says %s: sent normally instead, user pays, reason passed on", async (code, status) => {
    const { relayer } = channelsError(code, status);
    const sendSelf = vi.fn(async (_why: string) => SELF);
    const r = await submitClassic({ signedXdr: "SIGNED", sponsor: relayer, sendSelf });
    expect(r).toMatchObject({ hash: SELF, paidBy: "you" });
    expect(r.why).toContain(code);
    expect(sendSelf).toHaveBeenCalledTimes(1);
    expect(sendSelf.mock.calls[0]).toEqual([r.why]); // the page gets the reason to explain the 2nd signature
  });

  it("Channels down (network error) or throwing: user pays", async () => {
    const down = createChannelsRelayer({
      apiKey: "k",
      fetchFn: vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    });
    expect(await submitClassic({ signedXdr: "S", sponsor: down, sendSelf: async () => SELF })).toMatchObject({ paidBy: "you", why: "Channels: Failed to fetch" });
    const throwing = { sendXdr: vi.fn(async () => Promise.reject(new Error("boom"))) };
    expect(await submitClassic({ signedXdr: "S", sponsor: throwing, sendSelf: async () => SELF })).toMatchObject({ paidBy: "you", why: "Channels: boom" });
  });

  it("if the normal send also fails, the error reaches the page (nothing hidden)", async () => {
    const { relayer } = channelsError("POOL_CAPACITY", 503);
    await expect(
      submitClassic({ signedXdr: "S", sponsor: relayer, sendSelf: async () => Promise.reject(new Error("tx_bad_seq")) }),
    ).rejects.toThrow("tx_bad_seq");
  });
});

describe("passkey wallets: sponsor first, else the TESTNET-ONLY backup payer", () => {
  const backupOk = (): KitRelayer => ({
    send: vi.fn(async () => ({ success: true, hash: BACKUP })),
    sendXdr: vi.fn(async () => ({ success: false, error: "n/a" })),
  });

  it("sponsored: Channels builds and pays; the backup is never used", async () => {
    const { relayer: sponsor } = channelsAnswering(200, { success: true, data: { hash: SPONSORED, status: "confirmed" } });
    const backup = backupOk();
    const r = createPasskeyRelayer(sponsor, backup);
    expect(await r.send("FUNC", ["AUTH"])).toMatchObject({ success: true, hash: SPONSORED });
    expect(r.lastPaidBy).toBe("sponsor");
    expect(backup.send).not.toHaveBeenCalled();
  });

  it("Channels error → TESTNET-ONLY backup pays, with the reason", async () => {
    const { relayer: sponsor } = channelsError("POOL_CAPACITY", 503);
    const backup = backupOk();
    const r = createPasskeyRelayer(sponsor, backup);
    expect(await r.send("FUNC", ["AUTH"])).toMatchObject({ success: true, hash: BACKUP });
    expect(backup.send).toHaveBeenCalledWith("FUNC", ["AUTH"]); // the same signed authorization
    expect(r.lastPaidBy).toBe("testnetBackup");
    expect(r.lastWhy).toContain("POOL_CAPACITY");
  });

  it("fee limit reached → backup", async () => {
    const { relayer: sponsor } = channelsError("FEE_LIMIT_EXCEEDED", 429);
    const r = createPasskeyRelayer(sponsor, backupOk());
    await r.send("F", []);
    expect(r.lastPaidBy).toBe("testnetBackup");
  });

  it("key missing → backup straight away", async () => {
    const backup = backupOk();
    const r = createPasskeyRelayer(null, backup);
    await r.send("F", []);
    expect(r.lastPaidBy).toBe("testnetBackup");
    expect(r.lastWhy).toBe("no sponsor key");
  });

  it("both fail → a failure (no one paid), so the page shows its error", async () => {
    const { relayer: sponsor } = channelsError("POOL_CAPACITY", 503);
    const backup: KitRelayer = { send: async () => ({ success: false, error: "friendbot down" }), sendXdr: async () => ({ success: false }) };
    const r = createPasskeyRelayer(sponsor, backup);
    expect(await r.send("F", [])).toMatchObject({ success: false, error: "friendbot down" });
    expect(r.lastPaidBy).toBeUndefined();
  });
});

describe("sponsor switch", () => {
  it("no key → no sponsor; ?sponsor=off → no sponsor; key → sponsor", () => {
    expect(makeSponsor("", "")).toBeNull();
    expect(makeSponsor("k", "?sponsor=off")).toBeNull();
    expect(makeSponsor("k", "?debug=1&sponsor=off")).toBeNull();
    expect(makeSponsor("k", "?debug=1")).not.toBeNull();
    expect(sponsorSwitchedOff("?sponsor=on")).toBe(false);
  });
});

describe("what the page shows", () => {
  it("fee lines", () => {
    expect(feeLine({ paidBy: "sponsor" })).toBe("Network fee paid by Lifafa's sponsor.");
    expect(feeLine({ paidBy: "you", feeStroops: 983_272n })).toBe("You paid the network fee (0.0983272 XLM).");
    expect(feeLine({ paidBy: "you" })).toBe("You paid the network fee.");
    expect(feeLine({ paidBy: "testnetBackup" })).toMatch(/TESTNET-only backup payer/);
    expect(feeDebugText({ paidBy: "you", feeStroops: 100_000n, why: "Channels: POOL_CAPACITY" })).toBe(
      "you 0.01 XLM (Channels: POOL_CAPACITY)",
    );
  });

  it("formatXlm", () => {
    expect(formatXlm(317_351n)).toBe("0.0317351");
    expect(formatXlm(10_000_000n)).toBe("1");
    expect(formatXlm(0n)).toBe("0");
  });
});

describe("sponsored classic claim window (Channels: at most 60 s ahead)", () => {
  it("50 s on the network's clock, whatever the phone's clock says", () => {
    expect(sponsoredTimeout(1000, 1000)).toBe(50); // clock right
    expect(sponsoredTimeout(1000, 1020)).toBe(30); // phone 20 s fast → shorter local timeout
    expect(sponsoredTimeout(1000, 980)).toBe(70); // phone 20 s slow → still 50 s on the network
    expect(sponsoredTimeout(1000, 2000)).toBe(15); // never below 15 s
  });
});

describe("classic fallback: the second signature is always explained", () => {
  it("approval too slow: no sponsor call, the given reason is used", async () => {
    const sendSelf = vi.fn(async (_why: string) => SELF);
    const r = await submitClassic({ signedXdr: "S", sponsor: null, noSponsorWhy: "your wallet approval took longer than the sponsor allows", sendSelf });
    expect(r).toMatchObject({ paidBy: "you" });
    expect(sendSelf.mock.calls[0][0]).toMatch(/took longer/);
  });

  it("plain-words reasons and the message shown before the wallet asks again", () => {
    expect(sponsorReason("Channels: FEE_LIMIT_EXCEEDED – x")).toBe("its free allowance is used up for now");
    expect(sponsorReason("Channels: POOL_CAPACITY – x")).toBe("it is busy right now");
    expect(sponsorReason("Channels: HTTP 401 – Unauthorized")).toBe("it couldn't take this one right now");
    expect(secondSignatureMessage("Channels: POOL_CAPACITY")).toBe(
      "Lifafa's fee sponsor couldn't send your claim: it is busy right now. " +
        "Your wallet will ask you to approve once more; this time you pay the small network fee yourself (usually under 0.01 XLM). " +
        "Approving again is safe: each wallet gets one share only.",
    );
  });
});