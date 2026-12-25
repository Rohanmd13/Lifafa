// Find a passkey wallet again when this browser has no record of it (data cleared, new browser,
// or a passkey synced from another device). No indexer and no server of ours:
//
//   1. The passkey tells us its ID when the person uses it ("I already have a Lifafa wallet").
//   2. Wallet address = fixed formula: the kit's public shared deployer + network + sha256(passkey ID).
//   3. Its creation transaction is found in PUBLIC testnet data: the wallet's ledger entry says in
//      which ledger it was last changed (for Lifafa wallets, the ledger it was created), and that
//      ledger's transactions include the one that created it. Stellar RPC first; Horizon (full
//      history) when RPC no longer keeps that ledger.
//   4. These public facts are given to the kit as a HINT. The kit then checks everything itself on
//      chain (creation transaction, deployer, salt, signer) and verifies the fingerprint. A wrong
//      hint cannot open someone else's wallet; it only fails.
//
// Only Stellar's own testnet services are asked, and only with the wallet address and ledger
// numbers. The passkey ID never leaves the browser.

import { Address, hash, Horizon, rpc, StrKey, xdr } from "lifafa";
import type { StorageAdapter, StoredCredential, StoredSession } from "smart-account-kit";
import { config } from "./config";

/** Public facts about how a wallet was created (all from public chain data). */
export type WalletBirth = { contractId: string; creationTransactionHash: string; creationLedger: number; birthWasmHash: string };

function base64UrlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** The contract address a createContractV2 call makes (same formula as the network). */
function createdAddress(preimage: xdr.ContractIdPreimage): string {
  const id = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(config.networkPassphrase) as never),
      contractIdPreimage: preimage,
    }),
  );
  return StrKey.encodeContract(hash(id.toXDR()));
}

/** Step 2: the wallet address for a passkey ID (base64url), made by `deployer` (the kit's shared one). */
export function walletAddressFor(credentialId: string, deployer: string): string {
  return createdAddress(
    xdr.ContractIdPreimage.contractIdPreimageFromAddress(
      new xdr.ContractIdPreimageFromAddress({
        address: Address.fromString(deployer).toScAddress(),
        salt: hash(base64UrlToBytes(credentialId) as never),
      }),
    ),
  );
}

/** If this transaction envelope created `contractId`, return its account code (WASM hash). */
export function birthWasmIn(envelope: xdr.TransactionEnvelope, contractId: string): string | undefined {
  const tx =
    envelope.switch() === xdr.EnvelopeType.envelopeTypeTxFeeBump()
      ? envelope.feeBump().tx().innerTx().v1().tx()
      : envelope.switch() === xdr.EnvelopeType.envelopeTypeTx()
        ? envelope.v1().tx()
        : undefined;
  for (const op of tx?.operations() ?? []) {
    if (op.body().switch() !== xdr.OperationType.invokeHostFunction()) continue;
    const fn = op.body().invokeHostFunctionOp().hostFunction();
    if (fn.switch() !== xdr.HostFunctionType.hostFunctionTypeCreateContractV2()) continue;
    const args = fn.createContractV2();
    if (createdAddress(args.contractIdPreimage()) !== contractId) continue;
    const exe = args.executable();
    if (exe.switch() !== xdr.ContractExecutableType.contractExecutableWasm()) return undefined;
    return exe.wasmHash().toString("hex");
  }
  return undefined;
}

/** One transaction as both data sources give it. */
type FoundTx = { hash: string; ledger: number; envelope: xdr.TransactionEnvelope; successful: boolean };

export interface RecoveryDeps {
  /** Ledger where the wallet's main entry was last changed, or undefined if it doesn't exist. */
  lastModifiedLedger(contractId: string): Promise<number | undefined>;
  /** All transactions in one ledger (RPC, or Horizon if RPC no longer has it). */
  ledgerTransactions(ledger: number): Promise<FoundTx[]>;
}

/** Step 3: find the transaction that created `contractId`. Undefined if it can't be found. */
export async function findWalletBirth(contractId: string, deps: RecoveryDeps = liveDeps()): Promise<WalletBirth | undefined> {
  const ledger = await deps.lastModifiedLedger(contractId);
  if (ledger === undefined) return undefined; // no such wallet on testnet
  for (const t of await deps.ledgerTransactions(ledger)) {
    if (!t.successful) continue;
    const wasm = birthWasmIn(t.envelope, contractId);
    if (wasm) return { contractId, creationTransactionHash: t.hash, creationLedger: t.ledger, birthWasmHash: wasm };
  }
  return undefined;
}

/**
 * The browser's wallet storage, plus HINTS kept only in memory. A hint is the public facts found
 * above, for a passkey this browser has no record of. The kit reads it like a stored record, checks
 * it on chain, and on success saves its own full, verified record (which replaces the hint).
 * Hints are never written to localStorage and are not listed as wallets of this browser.
 */
export class RecoveryStorage implements StorageAdapter {
  private hints = new Map<string, StoredCredential>();
  constructor(private inner: StorageAdapter) {}

  hint(credential: StoredCredential): void {
    this.hints.set(credential.credentialId, credential);
  }
  async get(id: string) {
    return (await this.inner.get(id)) ?? this.hints.get(id) ?? null;
  }
  async save(credential: StoredCredential) {
    this.hints.delete(credential.credentialId);
    await this.inner.save(credential);
  }
  async update(id: string, updates: Partial<Omit<StoredCredential, "credentialId" | "publicKey">>) {
    const hint = this.hints.get(id);
    if (hint && !(await this.inner.get(id))) this.hints.set(id, { ...hint, ...updates });
    else await this.inner.update(id, updates);
  }
  async delete(id: string) {
    this.hints.delete(id);
    await this.inner.delete(id);
  }
  async clear() {
    this.hints.clear();
    await this.inner.clear();
  }
  getAll() {
    return this.inner.getAll();
  }
  getByContract(contractId: string) {
    return this.inner.getByContract(contractId);
  }
  saveSession(session: StoredSession) {
    return this.inner.saveSession(session);
  }
  getSession() {
    return this.inner.getSession();
  }
  clearSession() {
    return this.inner.clearSession();
  }
}

/**
 * Called right after the passkey prompt, with the passkey's ID. If this browser has no record of
 * that passkey, look up its wallet and add the public hint. Never throws.
 */
export async function addRecoveryHint(
  storage: RecoveryStorage,
  credentialId: string,
  deployer: string,
  find: (contractId: string) => Promise<WalletBirth | undefined> = findWalletBirth,
): Promise<boolean> {
  try {
    if (await storage.get(credentialId)) return false; // already known here: nothing to do
    const contractId = walletAddressFor(credentialId, deployer);
    const birth = await find(contractId);
    if (!birth) return false;
    storage.hint({
      credentialId,
      contractId,
      // Not known yet: the kit reads the real public key from the wallet's creation on chain.
      publicKey: undefined as unknown as Uint8Array,
      createdAt: Date.now(),
      isPrimary: true,
      deploymentStatus: "pending", // the kit marks it "deployed" only after its own checks pass
      birthWasmHash: birth.birthWasmHash,
      creationTransactionHash: birth.creationTransactionHash,
      creationLedger: birth.creationLedger,
    });
    return true;
  } catch (err) {
    console.warn("wallet recovery lookup:", err);
    return false;
  }
}

// ---------- live testnet data sources ----------

function liveDeps(): RecoveryDeps {
  const server = new rpc.Server(config.rpcUrl);
  return {
    async lastModifiedLedger(contractId) {
      const key = xdr.LedgerKey.contractData(
        new xdr.LedgerKeyContractData({
          contract: Address.fromString(contractId).toScAddress(),
          key: xdr.ScVal.scvLedgerKeyContractInstance(),
          durability: xdr.ContractDataDurability.persistent(),
        }),
      );
      const { entries } = await server.getLedgerEntries(key);
      return entries[0]?.lastModifiedLedgerSeq;
    },

    async ledgerTransactions(ledger) {
      const found: FoundTx[] = [];
      try {
        // Stellar RPC keeps about a week of transactions.
        let cursor: string | undefined;
        for (let page = 0; page < 20; page++) {
          const res = await server.getTransactions(
            cursor ? { pagination: { cursor, limit: 200 } } : { startLedger: ledger, pagination: { limit: 200 } },
          );
          for (const t of res.transactions) {
            if (t.ledger === ledger) {
              found.push({ hash: t.txHash, ledger: t.ledger, envelope: t.envelopeXdr, successful: t.status === "SUCCESS" });
            }
          }
          const last = res.transactions.at(-1);
          if (!last || last.ledger > ledger || res.transactions.length < 200) return found;
          cursor = res.cursor;
        }
        return found;
      } catch {
        // Older than RPC keeps: ask Horizon, which has the full testnet history.
        const horizon = new Horizon.Server(config.passkey.horizonUrl);
        let page = await horizon.transactions().forLedger(ledger).limit(200).call();
        for (let i = 0; i < 20 && page.records.length > 0; i++) {
          for (const r of page.records) {
            found.push({
              hash: r.hash,
              ledger: r.ledger_attr,
              envelope: xdr.TransactionEnvelope.fromXDR(r.envelope_xdr, "base64"),
              successful: r.successful,
            });
          }
          page = await page.next();
        }
        return found;
      }
    },
  };
}
