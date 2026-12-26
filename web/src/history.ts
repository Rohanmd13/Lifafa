// "My lifafas": what a wallet sent and received, read from the contract's own storage through Stellar RPC.
//   1. NextId            how many lifafas exist
//   2. every Lifafa(id)  sent = the sender is this wallet
//   3. Claimed(id, me)   received = this record exists
// Events only add dates and transaction links. No amount or status ever comes from an event or this device.
// Reading every lifafa is fine for a small testnet contract; a busy one needs an indexer (SECURITY.md).
import { Address, nativeToScVal, rpc, scValToNative, xdr } from "lifafa";
import { claimView } from "./claimView";
import { config } from "./config";
import type { Lifafa } from "./lifafa";

export const MAX_KEYS = 200; // Stellar RPC's limit for one getLedgerEntries call
const PARALLEL = 4;

export type StoredLifafa = Lifafa & { id: bigint };
export type WalletHistory = {
  sent: StoredLifafa[]; // newest first
  received: StoredLifafa[];
  /** Some lifafas are archived by the network (or missing), so they are not in the lists. */
  older: boolean;
};

export type EntrySource = Pick<rpc.Server, "getLedgerEntries">;
export type EventSource = Pick<rpc.Server, "getEvents" | "getHealth">;
const server = () => new rpc.Server(config.rpcUrl);

// ---------- contract storage keys ----------

const symbol = (name: string) => xdr.ScVal.scvSymbol(name);
const u64 = (id: bigint) => nativeToScVal(id, { type: "u64" });
const contractData = (key: xdr.ScVal) =>
  xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(config.lifafaContractId).toScAddress(),
      key,
      durability: xdr.ContractDataDurability.persistent(),
    }),
  );
export const instanceKey = () => contractData(xdr.ScVal.scvLedgerKeyContractInstance());
export const lifafaKey = (id: bigint) => contractData(xdr.ScVal.scvVec([symbol("Lifafa"), u64(id)]));
export const claimedKey = (id: bigint, wallet: string) =>
  contractData(xdr.ScVal.scvVec([symbol("Claimed"), u64(id), new Address(wallet).toScVal()]));

// ---------- reading ----------

/** Values of the keys that are live now, by position. Archived ones still come back from RPC: they are left out. */
async function readLive(keys: xdr.LedgerKey[], source: EntrySource): Promise<Map<number, xdr.ScVal>> {
  const out = new Map<number, xdr.ScVal>();
  const position = new Map(keys.map((k, i) => [k.toXDR("base64"), i]));
  const starts = Array.from({ length: Math.ceil(keys.length / MAX_KEYS) }, (_, i) => i * MAX_KEYS);
  for (let i = 0; i < starts.length; i += PARALLEL) {
    const answers = await Promise.all(starts.slice(i, i + PARALLEL).map((s) => source.getLedgerEntries(...keys.slice(s, s + MAX_KEYS))));
    for (const { entries, latestLedger } of answers) {
      for (const e of entries) {
        const at = position.get(e.key.toXDR("base64"));
        if (at !== undefined && (e.liveUntilLedgerSeq ?? 0) >= latestLedger) out.set(at, e.val.contractData().val());
      }
    }
  }
  return out;
}

async function readNextId(source: EntrySource): Promise<bigint> {
  const { entries } = await source.getLedgerEntries(instanceKey());
  if (!entries.length) throw new Error("the contract could not be read");
  const stored = entries[0].val.contractData().val().instance().storage() ?? [];
  const next = stored.find((e) => String(scValToNative(e.key())) === "NextId");
  return next ? BigInt(scValToNative(next.val())) : 0n; // no lifafa made yet
}

export async function readHistory(wallet: string, source: EntrySource = server()): Promise<WalletHistory> {
  const next = await readNextId(source);
  const ids = Array.from({ length: Number(next) }, (_, i) => next - 1n - BigInt(i)); // newest first
  const live = await readLive(ids.map(lifafaKey), source);
  const all = ids.flatMap((id, i): StoredLifafa[] => {
    const val = live.get(i);
    return val ? [{ ...(scValToNative(val) as Lifafa), id }] : [];
  });
  const claimable = all.filter((l) => l.claimed_count > 0);
  const claimed = await readLive(claimable.map((l) => claimedKey(l.id, wallet)), source);
  return {
    sent: all.filter((l) => l.sender === wallet),
    received: claimable.filter((_, i) => claimed.has(i)),
    older: all.length < ids.length,
  };
}

// ---------- dates and transaction links (extra) ----------

export type EventNote = { at: number; tx: string };
/** By "created:12", "claimed:12" or "refunded:12". */
export type EventNotes = Map<string, EventNote>;
const WINDOW = 10_000; // ledgers one getEvents call looks through

/** This wallet's events that the RPC still has (about 7 days). */
export async function readEventNotes(wallet: string, source: EventSource = server()): Promise<EventNotes> {
  const notes: EventNotes = new Map();
  const { latestLedger, oldestLedger } = await source.getHealth();
  const me = new Address(wallet).toScVal().toXDR("base64");
  const topics = ["created", "claimed", "refunded"].map((n) => [symbol(n).toXDR("base64"), "*", me]);
  const filters: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [config.lifafaContractId], topics }];
  const first = oldestLedger + 50; // the oldest ledgers drop off while we read
  const starts: number[] = [];
  for (let end = latestLedger; end > first; end -= WINDOW) starts.push(Math.max(first, end - WINDOW));
  for (let i = 0; i < starts.length; i += PARALLEL) {
    const answers = await Promise.all(
      starts.slice(i, i + PARALLEL).map((startLedger) =>
        source.getEvents({ startLedger, endLedger: Math.min(startLedger + WINDOW, latestLedger), filters, limit: 1000 }),
      ),
    );
    for (const e of answers.flatMap((a) => a.events)) {
      const key = `${scValToNative(e.topic[0])}:${scValToNative(e.topic[1])}`;
      notes.set(key, { at: Math.floor(Date.parse(e.ledgerClosedAt) / 1000), tx: e.txHash });
    }
  }
  return notes;
}

// ---------- rules for what to show ----------

export type SentStatus = "Open" | "Closed" | "All claimed" | "Taken back";
export type SentAction = "copy" | "takeback" | "view";

/** Same rules as the claim page and the contract (claimView.ts). */
export function sentStatus(l: Lifafa, now: number): { status: SentStatus; action: SentAction } {
  switch (claimView(l, now).kind) {
    case "open":
      return { status: "Open", action: "copy" };
    case "expired":
      return { status: "Closed", action: "takeback" };
    case "allClaimed":
      return { status: "All claimed", action: "view" };
    case "takenBack":
      return { status: "Taken back", action: "view" };
  }
}

export type Money = { amount: bigint; ids: bigint[] };
/** Money still inside this wallet's lifafas: open ones, and closed ones it can take back. */
export function moneyInLifafas(sent: StoredLifafa[], now: number): { open: Money; takeBack: Money } {
  const sum = (action: SentAction): Money => {
    const some = sent.filter((l) => sentStatus(l, now).action === action);
    const left = (l: Lifafa) => l.amount_per_share * BigInt(l.share_count - l.claimed_count);
    return { amount: some.reduce((t, l) => t + left(l), 0n), ids: some.map((l) => l.id) };
  };
  return { open: sum("copy"), takeBack: sum("takeback") };
}

export const receivedTotal = (received: StoredLifafa[]): bigint => received.reduce((t, l) => t + l.amount_per_share, 0n);
