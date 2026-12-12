import { describe, expect, it, vi } from "vitest";
import { Account, Address, Keypair, Networks, Operation, TransactionBuilder, xdr } from "lifafa";
import { MemoryStorage, type StoredCredential } from "smart-account-kit";
import {
  addRecoveryHint,
  birthWasmIn,
  findWalletBirth,
  RecoveryStorage,
  walletAddressFor,
  type RecoveryDeps,
} from "./walletRecovery";

const DEPLOYER = Keypair.random().publicKey();
const WASM = "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1";
const CRED = "K7dHgPJvf9u0E0jVg0waVrtk-HelWEVWW5OjT_oqgaY"; // base64url, like a real passkey ID

/** A transaction that deploys a wallet for `credentialId`, the way the kit does (salt = sha256(ID)). */
async function deployEnvelope(credentialId: string): Promise<xdr.TransactionEnvelope> {
  const raw = Uint8Array.from(atob(credentialId.replace(/-/g, "+").replace(/_/g, "/") + "="), (c) => c.charCodeAt(0));
  const salt = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), "1"), {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.createCustomContract({
        address: Address.fromString(DEPLOYER),
        wasmHash: Uint8Array.from(WASM.match(/../g)!.map((h) => parseInt(h, 16))) as never,
        salt: salt as never,
      }),
    )
    .setTimeout(0)
    .build();
  return tx.toEnvelope();
}

describe("walletAddressFor", () => {
  it("gives the address the deploy transaction creates (salt = sha256 of the passkey ID)", async () => {
    const contractId = walletAddressFor(CRED, DEPLOYER);
    expect(contractId).toMatch(/^C[A-Z2-7]{55}$/);
    expect(birthWasmIn(await deployEnvelope(CRED), contractId)).toBe(WASM);
  });

  it("is different for a different passkey or deployer", () => {
    expect(walletAddressFor(CRED, DEPLOYER)).not.toBe(walletAddressFor("AAAA" + CRED.slice(4), DEPLOYER));
    expect(walletAddressFor(CRED, DEPLOYER)).not.toBe(walletAddressFor(CRED, Keypair.random().publicKey()));
  });
});

describe("findWalletBirth", () => {
  const contractId = walletAddressFor(CRED, DEPLOYER);

  function deps(txs: { hash: string; successful: boolean; envelope: xdr.TransactionEnvelope }[], ledger?: number): RecoveryDeps {
    return {
      lastModifiedLedger: vi.fn(async () => ledger),
      ledgerTransactions: vi.fn(async (l: number) => txs.map((t) => ({ ...t, ledger: l }))),
    };
  }

  it("finds the successful transaction that created this wallet in that ledger", async () => {
    const other = await deployEnvelope("AAAA" + CRED.slice(4));
    const mine = await deployEnvelope(CRED);
    const d = deps(
      [
        { hash: "other", successful: true, envelope: other },
        { hash: "failed", successful: false, envelope: mine },
        { hash: "mine", successful: true, envelope: mine },
      ],
      6217654,
    );
    expect(await findWalletBirth(contractId, d)).toEqual({
      contractId,
      creationTransactionHash: "mine",
      creationLedger: 6217654,
      birthWasmHash: WASM,
    });
    expect(d.ledgerTransactions).toHaveBeenCalledWith(6217654);
  });

  it("no wallet on testnet → undefined (and no ledger lookup)", async () => {
    const d = deps([], undefined);
    expect(await findWalletBirth(contractId, d)).toBeUndefined();
    expect(d.ledgerTransactions).not.toHaveBeenCalled();
  });

  it("creation not in that ledger → undefined", async () => {
    const d = deps([{ hash: "x", successful: true, envelope: await deployEnvelope("AAAA" + CRED.slice(4)) }], 5);
    expect(await findWalletBirth(contractId, d)).toBeUndefined();
  });
});

describe("RecoveryStorage (hints only in memory)", () => {
  const hint = { credentialId: "c1", contractId: "C1", isPrimary: true, deploymentStatus: "pending" } as unknown as StoredCredential;

  it("a hint can be read by ID, but is not saved and not listed as this browser's wallet", async () => {
    const inner = new MemoryStorage();
    const s = new RecoveryStorage(inner);
    s.hint(hint);
    expect(await s.get("c1")).toEqual(hint);
    expect(await s.getAll()).toEqual([]);
    expect(await inner.get("c1")).toBeNull();
    await s.update("c1", { deploymentStatus: "failed" });
    expect(await inner.get("c1")).toBeNull(); // updates to a hint stay in memory
  });

  it("the kit's verified save replaces the hint and is stored for real", async () => {
    const inner = new MemoryStorage();
    const s = new RecoveryStorage(inner);
    s.hint(hint);
    const verified = { ...hint, publicKey: new Uint8Array(65), deploymentStatus: "deployed" } as StoredCredential;
    await s.save(verified);
    expect(await inner.get("c1")).toEqual(verified);
    expect(await s.get("c1")).toEqual(verified);
  });
});

describe("addRecoveryHint", () => {
  const birth = { contractId: "", creationTransactionHash: "h", creationLedger: 9, birthWasmHash: WASM };

  it("adds a hint for an unknown passkey", async () => {
    const s = new RecoveryStorage(new MemoryStorage());
    const find = vi.fn(async (contractId: string) => ({ ...birth, contractId }));
    expect(await addRecoveryHint(s, CRED, DEPLOYER, find)).toBe(true);
    expect(find).toHaveBeenCalledWith(walletAddressFor(CRED, DEPLOYER));
    expect(await s.get(CRED)).toMatchObject({ contractId: walletAddressFor(CRED, DEPLOYER), creationTransactionHash: "h" });
  });

  it("does nothing for a passkey this browser already knows", async () => {
    const inner = new MemoryStorage();
    await inner.save({ credentialId: CRED, publicKey: new Uint8Array(65), contractId: "C", createdAt: 1 } as StoredCredential);
    const find = vi.fn();
    expect(await addRecoveryHint(new RecoveryStorage(inner), CRED, DEPLOYER, find)).toBe(false);
    expect(find).not.toHaveBeenCalled();
  });

  it("never throws: a failed lookup just adds nothing", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = new RecoveryStorage(new MemoryStorage());
    expect(await addRecoveryHint(s, CRED, DEPLOYER, async () => Promise.reject(new Error("rpc down")))).toBe(false);
    expect(await addRecoveryHint(s, CRED, DEPLOYER, async () => undefined)).toBe(false);
    expect(await s.get(CRED)).toBeNull();
  });
});
