import { describe, expect, it, vi } from "vitest";
import { WalletProvenanceError } from "smart-account-kit";
import { FeePayerError, FUNDING_FAILED_MESSAGE } from "./tempFeePayer";
import {
  createPasskeyWallets,
  PASSKEY_MESSAGES,
  passkeyProblem,
  timedPrompt,
  lastPromptDuration,
  resetPromptTiming,
  webAuthnErrorName,
  type PasskeyDeps,
  type PasskeyKit,
} from "./passkeyWallet";

const C = "CBQHNAXSI55GX2GN6D67GK7BHVPSLJUGZQEU7WJ5LKR5PNUCGLIMAO4K";

/** What the browser throws when someone closes the fingerprint prompt. */
const cancelError = () => Object.assign(new Error("The operation either timed out or was not allowed."), { name: "NotAllowedError" });

type Stored = { credentialId: string; deploymentStatus?: string };

function fakeKit(stored: Stored[] = []) {
  const kit = {
    createWallet: vi.fn(async () => ({
      credentialId: "cred-new",
      contractId: C,
      publicKey: new Uint8Array(65),
      rawResponse: {},
      submitResult: { success: true, hash: "h", ledger: 1 },
    })),
    connectWallet: vi.fn(async (o?: { credentialId?: string; prompt?: boolean }) =>
      o ? { contractId: C, credentialId: o.credentialId ?? "cred-old" } : null,
    ),
    credentials: {
      getAll: vi.fn(async () => stored),
      deploy: vi.fn(async () => ({ contractId: C, submitResult: { success: true, hash: "h", ledger: 1 } })),
    },
  };
  return kit;
}

function setup(kit = fakeKit(), extra: Partial<PasskeyDeps> = {}) {
  const deps: PasskeyDeps = {
    kit: () => kit as unknown as PasskeyKit,
    supported: () => true,
    prefund: vi.fn(async () => "GFEE"),
    ...extra,
  };
  return { kit, deps, wallets: createPasskeyWallets(deps) };
}

describe("create (I'm new: make a wallet)", () => {
  it("makes a passkey wallet, deployed through the fee payer, and returns its C... address", async () => {
    const { kit, deps, wallets } = setup();
    expect(await wallets.create()).toEqual({ ok: true, wallet: { contractId: C, credentialId: "cred-new" } });
    expect(kit.createWallet).toHaveBeenCalledWith("Lifafa", "Lifafa wallet", { autoSubmit: true });
    expect(deps.prefund).toHaveBeenCalledTimes(1);
  });

  it("reuses this browser's wallet instead of making a second one", async () => {
    const { kit, wallets } = setup(fakeKit([{ credentialId: "cred-old", deploymentStatus: "deployed" }]));
    expect(await wallets.create()).toEqual({ ok: true, wallet: { contractId: C, credentialId: "cred-old" } });
    expect(kit.createWallet).not.toHaveBeenCalled();
  });

  it("finishes an unfinished wallet (fingerprint saved, deploy failed) without a new passkey", async () => {
    const { kit, wallets } = setup(fakeKit([{ credentialId: "cred-half", deploymentStatus: "failed" }]));
    const out = await wallets.create();
    expect(out).toEqual({ ok: true, wallet: { contractId: C, credentialId: "cred-half" } });
    expect(kit.credentials.deploy).toHaveBeenCalledWith("cred-half", { autoSubmit: true });
    expect(kit.createWallet).not.toHaveBeenCalled();
  });

  it("cancel: simple message, nothing created", async () => {
    const kit = fakeKit();
    kit.createWallet.mockRejectedValueOnce(cancelError());
    const { wallets } = setup(kit);
    expect(await wallets.create()).toMatchObject({ ok: false, problem: "cancelled", message: PASSKEY_MESSAGES.cancelled, errorName: "NotAllowedError" });
  });

  it("unsupported browser: says so and never starts the kit or Friendbot", async () => {
    const { kit, deps, wallets } = setup(fakeKit(), { supported: () => false });
    expect(await wallets.create()).toMatchObject({ ok: false, problem: "unsupported" });
    expect(kit.createWallet).not.toHaveBeenCalled();
    expect(deps.prefund).not.toHaveBeenCalled();
  });

  it("deploy failure: simple message, no raw error text", async () => {
    const kit = fakeKit();
    kit.createWallet.mockResolvedValueOnce({
      credentialId: "c",
      contractId: C,
      publicKey: new Uint8Array(65),
      rawResponse: {},
      submitResult: { success: false, error: new Error("HostError: Error(Storage, ExceededLimit) ...") } as never,
    });
    const { wallets } = setup(kit);
    const out = await wallets.create();
    expect(out).toMatchObject({ ok: false, problem: "deploy", message: PASSKEY_MESSAGES.deploy });
    expect(JSON.stringify(out)).not.toContain("HostError");
  });

  it("Friendbot down: says 'couldn't get free test XLM'", async () => {
    const kit = fakeKit();
    kit.createWallet.mockResolvedValueOnce({
      credentialId: "c",
      contractId: C,
      publicKey: new Uint8Array(65),
      rawResponse: {},
      submitResult: { success: false, error: new Error("relayer failed") } as never,
    });
    const { wallets } = setup(kit, { prefund: async () => Promise.reject(new FeePayerError(FUNDING_FAILED_MESSAGE)) });
    expect(await wallets.create()).toMatchObject({ ok: false, problem: "funding", message: FUNDING_FAILED_MESSAGE });
  });

  it("network down while building: says check your internet", async () => {
    const kit = fakeKit();
    kit.createWallet.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { wallets } = setup(kit);
    expect(await wallets.create()).toMatchObject({ ok: false, problem: "network" });
  });
});

describe("reconnect (I already have a Lifafa wallet)", () => {
  it("opens the wallet made earlier", async () => {
    const { kit, wallets } = setup();
    expect(await wallets.reconnect()).toEqual({ ok: true, wallet: { contractId: C, credentialId: "cred-old" } });
    expect(kit.connectWallet).toHaveBeenCalledWith({ prompt: true });
    expect(kit.createWallet).not.toHaveBeenCalled();
  });

  it("cancel: simple message", async () => {
    const kit = fakeKit();
    kit.connectWallet.mockRejectedValueOnce(cancelError());
    expect(await setup(kit).wallets.reconnect()).toMatchObject({ ok: false, problem: "cancelled", errorName: "NotAllowedError" });
  });

  it("wallet made in another browser (indexer off): clear message with its address, no new wallet", async () => {
    const kit = fakeKit();
    kit.connectWallet.mockRejectedValueOnce(new WalletProvenanceError(C, "The indexer did not return one complete schema-2 birth claim."));
    const out = await setup(kit).wallets.reconnect();
    expect(out).toMatchObject({ ok: false, problem: "otherBrowser", contractId: C });
    expect(kit.createWallet).not.toHaveBeenCalled();
  });

  it("no wallet for this passkey: says so", async () => {
    const kit = fakeKit();
    kit.connectWallet.mockRejectedValueOnce(new Error("Smart account contract not found on-chain for credential x. The wallet may not have been deployed yet."));
    expect(await setup(kit).wallets.reconnect()).toMatchObject({ ok: false, problem: "notFound" });
  });

  it("unsupported browser: says so", async () => {
    const { kit, wallets } = setup(fakeKit(), { supported: () => false });
    expect(await wallets.reconnect()).toMatchObject({ ok: false, problem: "unsupported" });
    expect(kit.connectWallet).not.toHaveBeenCalled();
  });
});

describe("restore (silent, on page load)", () => {
  it("returns the saved wallet, or null, and never throws", async () => {
    const kit = fakeKit();
    kit.connectWallet.mockResolvedValueOnce({ contractId: C, credentialId: "s" } as never);
    const { wallets } = setup(kit);
    expect(await wallets.restore()).toEqual({ contractId: C, credentialId: "s" });
    expect(await wallets.restore()).toBeNull();
    kit.connectWallet.mockRejectedValueOnce(new Error("rpc down"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await wallets.restore()).toBeNull();
  });
});

describe("passkeyProblem", () => {
  it("sorts browser and kit errors into simple problems", () => {
    expect(passkeyProblem(cancelError()).problem).toBe("cancelled");
    expect(passkeyProblem(Object.assign(new Error("x"), { name: "AbortError" })).problem).toBe("cancelled");
    expect(passkeyProblem(new Error("WebAuthn is not supported in this browser")).problem).toBe("unsupported");
    expect(passkeyProblem(Object.assign(new Error("bad rp id"), { name: "SecurityError" })).problem).toBe("unsupported");
    expect(passkeyProblem(new FeePayerError(FUNDING_FAILED_MESSAGE)).problem).toBe("funding");
    expect(passkeyProblem("weird").problem).toBe("unknown");
  });
});

describe("webAuthnErrorName (for the in-app browser check and ?debug=1)", () => {
  it("finds the browser's error name, also inside a wrapped error", () => {
    expect(webAuthnErrorName(cancelError())).toBe("NotAllowedError");
    expect(webAuthnErrorName(Object.assign(new Error("kit failed"), { cause: cancelError() }))).toBe("NotAllowedError");
    expect(webAuthnErrorName(new TypeError("Failed to fetch"))).toBe("TypeError");
    expect(webAuthnErrorName(new Error("plain"))).toBeUndefined();
  });
});
describe("prompt timing (tells a blocked Face ID from a real cancel)", () => {
  it("timedPrompt remembers how long the call took, also when it fails", async () => {
    let t = 1000;
    const now = () => t;
    resetPromptTiming();
    expect(lastPromptDuration()).toBeUndefined();
    await expect(
      timedPrompt(async () => {
        t += 40;
        throw cancelError();
      }, now),
    ).rejects.toThrow();
    expect(lastPromptDuration()).toBe(40);
    await timedPrompt(async () => {
      t += 5000;
    }, now);
    expect(lastPromptDuration()).toBe(5000);
  });

  it("a failed create / reconnect carries the prompt time", async () => {
    const kit = fakeKit();
    kit.createWallet.mockRejectedValueOnce(cancelError());
    const out = await setup(kit, { promptMs: () => 35 }).wallets.create();
    expect(out).toMatchObject({ ok: false, problem: "cancelled", errorName: "NotAllowedError", promptMs: 35 });

    const kit2 = fakeKit();
    kit2.connectWallet.mockRejectedValueOnce(cancelError());
    expect(await setup(kit2, { promptMs: () => 4200 }).wallets.reconnect()).toMatchObject({ promptMs: 4200 });
  });

  it("no prompt ran: no time", async () => {
    const kit = fakeKit();
    kit.createWallet.mockRejectedValueOnce(cancelError());
    const out = await setup(kit, { promptMs: () => undefined }).wallets.create();
    expect(out).not.toHaveProperty("promptMs");
  });
});