// wallet.ts with the wallet kit and freighter-api MOCKED (no browser wallet needed).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Account, BASE_FEE, Keypair, Networks, Operation, TransactionBuilder } from "lifafa";

const kit = vi.hoisted(() => ({
  signTransaction: vi.fn(),
  selectedModule: { productId: "varial", productName: "Varial", getAddress: vi.fn() },
}));
const watcher = vi.hoisted(() => ({ watch: vi.fn(), stop: vi.fn(), created: [] as number[] }));
const kitState = vi.hoisted(() => ({ activeAddress: { value: undefined as string | undefined } }));

vi.mock("@creit.tech/stellar-wallets-kit/sdk", () => ({
  StellarWalletsKit: { init: vi.fn(), ...kit, get selectedModule() { return kit.selectedModule; } },
}));
vi.mock("@creit.tech/stellar-wallets-kit/state", () => kitState);
vi.mock("@creit.tech/stellar-wallets-kit/types", () => ({ Networks: { TESTNET: Networks.TESTNET } }));
vi.mock("@creit.tech/stellar-wallets-kit/modules/varial", () => ({ VarialModule: class {} }));
vi.mock("@creit.tech/stellar-wallets-kit/modules/xbull", () => ({ xBullModule: class {} }));
vi.mock("@creit.tech/stellar-wallets-kit/modules/lobstr", () => ({ LobstrModule: class {} }));
vi.mock("@stellar/freighter-api", () => ({
  WatchWalletChanges: class {
    constructor(timeout: number) {
      watcher.created.push(timeout);
    }
    watch = watcher.watch;
    stop = watcher.stop;
  },
}));

const { quietAddress, rememberAddress, signAs, watchVarial } = await import("./wallet");
const { WalletAccountChangedError } = await import("./walletSync");

function unsignedXdr(source: string): string {
  return new TransactionBuilder(new Account(source, "1"), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.bumpSequence({ bumpTo: "5" }))
    .setTimeout(60)
    .build()
    .toXDR();
}
function signWith(kp: Keypair) {
  return async (xdr: string) => {
    const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
    tx.sign(kp);
    return { signedTxXdr: tx.toXDR(), signerAddress: kp.publicKey() };
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  watcher.created.length = 0;
});

describe("signAs (before anything is sent)", () => {
  it("passes a signature from the account shown, always asking for TESTNET", async () => {
    const shown = Keypair.random();
    kit.signTransaction.mockImplementation(signWith(shown));
    const out = await signAs(shown.publicKey())(unsignedXdr(shown.publicKey()));
    expect(out.signerAddress).toBe(shown.publicKey());
    expect(kit.signTransaction).toHaveBeenCalledWith(expect.any(String), {
      networkPassphrase: Networks.TESTNET,
      address: shown.publicKey(),
    });
  });

  it("refuses a signature from another account (wallet switched)", async () => {
    const shown = Keypair.random();
    const other = Keypair.random();
    kit.signTransaction.mockImplementation(signWith(other));
    await expect(signAs(shown.publicKey())(unsignedXdr(shown.publicKey()))).rejects.toBeInstanceOf(
      WalletAccountChangedError,
    );
  });
});

describe("quietAddress", () => {
  it("asks Varial without the access prompt", async () => {
    const a = Keypair.random().publicKey();
    kit.selectedModule.getAddress.mockResolvedValue({ address: a });
    expect(await quietAddress("varial")).toBe(a);
    expect(kit.selectedModule.getAddress).toHaveBeenCalledWith({ skipRequestAccess: true });
  });
  it("does not ask the xBull web wallet (it would open a popup)", async () => {
    expect(await quietAddress("xbull")).toBeUndefined();
    expect(kit.selectedModule.getAddress).not.toHaveBeenCalled();
  });
  it("locked wallet / error -> undefined, never a throw", async () => {
    kit.selectedModule.getAddress.mockRejectedValue({ code: -1, message: "locked" });
    expect(await quietAddress("varial")).toBeUndefined();
    kit.selectedModule.getAddress.mockResolvedValue({ address: "" });
    expect(await quietAddress("lobstr")).toBeUndefined();
  });
});

describe("watchVarial", () => {
  it("watches Varial every 2 s and can stop", () => {
    const stop = watchVarial("varial", () => undefined);
    expect(watcher.created).toEqual([2000]);
    expect(watcher.watch).toHaveBeenCalledTimes(1);
    stop();
    expect(watcher.stop).toHaveBeenCalledTimes(1);
  });
  it("does nothing for wallets that can't report changes", () => {
    watchVarial("xbull", () => undefined)();
    watchVarial("lobstr", () => undefined)();
    expect(watcher.created).toEqual([]);
  });
});

describe("rememberAddress", () => {
  it("updates the kit's saved address so a reload shows the new account", () => {
    const b = Keypair.random().publicKey();
    const w = rememberAddress({ address: "GOLD", walletId: "varial", walletName: "Varial" }, b);
    expect(w.address).toBe(b);
    expect(kitState.activeAddress.value).toBe(b);
  });
});
