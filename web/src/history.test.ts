import { Address, nativeToScVal, scValToNative, xdr, type rpc } from "lifafa";
import { describe, expect, it, vi } from "vitest";
import {
  claimedKey, instanceKey, lifafaKey, MAX_KEYS, moneyInLifafas, readEventNotes, readHistory, receivedTotal, sentStatus,
  type EntrySource, type EventSource, type StoredLifafa,
} from "./history";
import { latestOnly } from "./latest";
import { receivedRow, sentRow, skeletonRows } from "./historyRows";

const ME = "GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2";
const OTHER = "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE";
const PASSKEY = "CBLJGAUOBRS4GIHTFAMG6AEVNDF34S2P2D2VQEYXYRVK6GBNEYGIMNC6";
const NOW = 1_798_000_000;
const LEDGER = 1000;

type L = Partial<Omit<StoredLifafa, "id">> & { live?: number; claimers?: string[]; claimLive?: number };
const base = { sender: ME, amount_per_share: 10_000_000n, share_count: 5, claimed_count: 0, expires_at: BigInt(NOW + 3600), refunded: false };

const lifafaVal = (l: typeof base) =>
  xdr.ScVal.scvMap(
    ([
      ["amount_per_share", nativeToScVal(l.amount_per_share, { type: "i128" })],
      ["claimed_count", nativeToScVal(l.claimed_count, { type: "u32" })],
      ["expires_at", nativeToScVal(l.expires_at, { type: "u64" })],
      ["refunded", xdr.ScVal.scvBool(l.refunded)],
      ["sender", new Address(l.sender).toScVal()],
      ["share_count", nativeToScVal(l.share_count, { type: "u32" })],
    ] as [string, xdr.ScVal][]).map(([k, val]) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(k), val })),
  );

/** Contract storage as Stellar RPC gives it. `live: 0` = archived: RPC still returns the entry. */
function chain(lifafas: (L | null)[]) {
  const store = new Map<string, { val: () => unknown; live: number }>();
  const put = (key: xdr.LedgerKey, val: xdr.ScVal, live: number) =>
    store.set(key.toXDR("base64"), { val: () => ({ contractData: () => ({ val: () => val }) }), live });
  const next = new xdr.ScMapEntry({ key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("NextId")]), val: nativeToScVal(BigInt(lifafas.length), { type: "u64" }) });
  const instance = new xdr.ScContractInstance({ executable: xdr.ContractExecutable.contractExecutableStellarAsset(), storage: [next] });
  put(instanceKey(), xdr.ScVal.scvContractInstance(instance), LEDGER + 9);
  lifafas.forEach((l, i) => {
    if (!l) return; // missing altogether
    const { live = LEDGER + 5, claimers = [], claimLive = LEDGER + 5, ...rest } = l;
    put(lifafaKey(BigInt(i)), lifafaVal({ ...base, claimed_count: claimers.length, ...rest }), live);
    for (const c of claimers) put(claimedKey(BigInt(i), c), xdr.ScVal.scvBool(true), claimLive);
  });
  const sizes: number[] = [];
  const getLedgerEntries = vi.fn(async (...keys: xdr.LedgerKey[]) => {
    sizes.push(keys.length);
    if (keys.length > 200) throw new Error("key count exceeds maximum supported (200)");
    const entries = keys.flatMap((key) => {
      const e = store.get(key.toXDR("base64"));
      return e ? [{ key, val: e.val(), liveUntilLedgerSeq: e.live }] : [];
    });
    return { entries, latestLedger: LEDGER } as unknown as rpc.Api.GetLedgerEntriesResponse;
  });
  return { source: { getLedgerEntries } as unknown as EntrySource, sizes };
}
const ids = (list: StoredLifafa[]) => list.map((l) => Number(l.id));

describe("sent and received", () => {
  it("sent = this wallet is the sender; received = its Claimed record exists; newest first", async () => {
    const { source } = chain([{}, { sender: OTHER, claimers: [ME] }, { sender: OTHER, claimers: [PASSKEY] }, { claimers: [OTHER] }, { sender: OTHER }]);
    const mine = await readHistory(ME, source);
    expect([ids(mine.sent), ids(mine.received), mine.older]).toEqual([[3, 0], [1], false]);
    const passkey = await readHistory(PASSKEY, source);
    expect([ids(passkey.sent), ids(passkey.received)]).toEqual([[], [2]]);
  });
  it("shows exactly what the contract stores", async () => {
    const { source } = chain([{ amount_per_share: 5_000_000n, share_count: 2, claimers: [ME] }]);
    expect((await readHistory(ME, source)).sent[0]).toEqual({ ...base, id: 0n, amount_per_share: 5_000_000n, share_count: 2, claimed_count: 1 });
  });
  it("no lifafas at all", async () => {
    expect(await readHistory(ME, chain([]).source)).toEqual({ sent: [], received: [], older: false });
  });
  it("a failed read is an error, never an empty list", async () => {
    const source = { getLedgerEntries: async () => Promise.reject(new Error("Failed to fetch")) } as unknown as EntrySource;
    await expect(readHistory(ME, source)).rejects.toThrow("Failed to fetch");
  });
});

describe("archived entries", () => {
  it("archived (still returned by RPC) and missing lifafas are skipped, and it says so", async () => {
    const { source } = chain([{ live: 0 }, { live: LEDGER - 1 }, null, { live: LEDGER }]);
    const h = await readHistory(ME, source);
    expect([ids(h.sent), h.older]).toEqual([[3], true]);
  });
  it("an archived Claimed record doesn't count", async () => {
    expect((await readHistory(ME, chain([{ sender: OTHER, claimers: [ME], claimLive: 0 }]).source)).received).toEqual([]);
  });
});

it("more than 200 lifafas: read in batches of at most 200, none lost", async () => {
  const { source, sizes } = chain(Array.from({ length: 450 }, (_, i) => (i % 2 ? { sender: OTHER, claimers: [ME] } : { claimers: [OTHER] })));
  const h = await readHistory(ME, source);
  expect([h.sent.length, h.received.length, h.older]).toEqual([225, 225, false]);
  expect(Math.max(...sizes)).toBe(MAX_KEYS);
  expect(sizes).toEqual([1, 200, 200, 50, 200, 200, 50]);
  expect(ids(h.sent).slice(0, 2)).toEqual([448, 446]);
});

describe("status and action", () => {
  const at = (o: Partial<typeof base>) => sentStatus({ ...base, ...o }, NOW);
  it("follows the contract's rules", () => {
    expect(at({})).toEqual({ status: "Open", action: "copy" });
    expect(at({ expires_at: BigInt(NOW) })).toEqual({ status: "Closed", action: "takeback" }); // closes AT the end time
    expect(at({ claimed_count: 5 })).toEqual({ status: "All claimed", action: "view" });
    expect(at({ claimed_count: 5, expires_at: 1n })).toEqual({ status: "All claimed", action: "view" });
    expect(at({ refunded: true, expires_at: 1n })).toEqual({ status: "Taken back", action: "view" });
  });
  it("adds up money still open, money to take back, and money received", () => {
    const l = (id: bigint, o: Partial<typeof base>) => ({ ...base, ...o, id });
    const list = [l(1n, { claimed_count: 4 }), l(2n, { expires_at: 1n, claimed_count: 2 }), l(3n, { expires_at: 1n, refunded: true }), l(4n, { claimed_count: 5 })];
    expect(moneyInLifafas(list, NOW)).toEqual({ open: { amount: 10_000_000n, ids: [1n] }, takeBack: { amount: 30_000_000n, ids: [2n] } });
    expect(receivedTotal(list)).toBe(40_000_000n);
  });
});

describe("rows", () => {
  const l = { ...base, id: 12n, claimed_count: 1 };
  it("the right button for each status, and the cover only when this device knows it", () => {
    expect(sentRow(l, NOW)).toContain('data-copy="12"');
    expect(sentRow({ ...l, expires_at: 1n }, NOW)).toContain('data-takeback="12"');
    expect(sentRow({ ...l, refunded: true }, NOW)).toContain('href="/l/12"');
    expect(sentRow({ ...l, refunded: true }, NOW, "diwali")).toContain('href="/l/12/diwali"');
    expect(sentRow(l, NOW)).toContain("1 of 5 claimed");
  });
  it("received: amount and sender always, date only when known", () => {
    expect(receivedRow(l, NOW).replace(/<[^>]+>/g, "")).toContain("+1 USDC");
    expect(receivedRow(l, NOW)).toMatch(/row-meta">from /);
    expect(receivedRow(l, NOW, "classic", NOW - 86_400 * 3)).toMatch(/row-meta">[^<]+, from /);
  });
  it("the loading outline shows no numbers", () => {
    expect((skeletonRows("sent", 2) + skeletonRows("received", 2)).replace(/<[^>]+>/g, "").trim()).toBe("");
  });
});

describe("events", () => {
  it("only add dates and links, asked for this wallet, across the whole window the RPC keeps", async () => {
    const asked: rpc.Server.GetEventsRequest[] = [];
    const source = {
      getHealth: async () => ({ latestLedger: 50_000, oldestLedger: 20_000 }),
      getEvents: async (r: rpc.Server.GetEventsRequest) => {
        asked.push(r);
        const topic = [xdr.ScVal.scvSymbol("claimed"), nativeToScVal(7n, { type: "u64" })];
        return { events: asked.length === 1 ? [{ topic, ledgerClosedAt: "2026-12-25T20:04:04Z", txHash: "ab" }] : [] };
      },
    } as unknown as EventSource;
    const notes = await readEventNotes(ME, source);
    expect([...notes]).toEqual([["claimed:7", { at: 1798229044, tx: "ab" }]]);
    const spans = asked.map((r) => [r.startLedger!, r.endLedger!]).sort((a, b) => a[0] - b[0]);
    expect(spans).toEqual([[20_050, 30_050], [30_000, 40_000], [40_000, 50_000]]);
    const topics = (asked[0].filters[0].topics as string[][]).map((t) => t.map((x) => (x === "*" ? x : String(scValToNative(xdr.ScVal.fromXDR(x, "base64"))))));
    expect(topics).toEqual([["created", "*", ME], ["claimed", "*", ME], ["refunded", "*", ME]]);
  });
});

it("switching wallet while the first is still loading: the late answer is dropped", async () => {
  const reads = latestOnly();
  let shown = "";
  const load = async (wallet: string, ms: number) => {
    const current = reads.start();
    await new Promise((r) => setTimeout(r, ms));
    if (current()) shown = wallet;
  };
  await Promise.all([load("first", 30), load("second", 5)]);
  expect(shown).toBe("second");
  const p = load("third", 5);
  reads.cancel(); // disconnected
  await p;
  expect(shown).toBe("second");
});
