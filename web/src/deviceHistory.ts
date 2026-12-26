// What this device remembers about lifafas created here: number, cover and transaction hash. The cover is not
// on the chain, so without this it shows as Classic. Never kept: the greeting, a wallet, or an amount.
import { config } from "./config";
import { coverById, type CoverId } from "./covers";

const KEY = "lifafa:created";
const MAX = 200; // newest kept
export type CreatedHere = { cover: CoverId; tx?: string };
type Saved = { contract: string; items: Record<string, CreatedHere> };

/** Pure: only well-formed records of this contract count. */
export function parseCreated(text: string | null, contract: string = config.lifafaContractId): Map<string, CreatedHere> {
  const out = new Map<string, CreatedHere>();
  try {
    const saved = JSON.parse(text ?? "null") as Saved | null;
    if (saved?.contract !== contract) return out;
    for (const [id, item] of Object.entries(saved.items ?? {})) {
      if (!/^\d{1,20}$/.test(id) || !item) continue;
      const tx = /^[0-9a-f]{64}$/.test(String(item.tx)) ? item.tx : undefined;
      out.set(id, { cover: coverById(item.cover).id, tx });
    }
  } catch {
    // damaged: treat as empty
  }
  return out;
}

export function createdHere(): Map<string, CreatedHere> {
  try {
    return parseCreated(localStorage.getItem(KEY));
  } catch {
    return new Map();
  }
}

/** The caller has no greeting to give: it can't be saved by mistake. */
export function rememberCreated(id: bigint, cover: CoverId, tx: string): void {
  try {
    const all = [...createdHere()].filter(([k]) => k !== id.toString());
    all.push([id.toString(), { cover, tx }]);
    all.sort((a, b) => (BigInt(a[0]) < BigInt(b[0]) ? -1 : 1));
    const saved: Saved = { contract: config.lifafaContractId, items: Object.fromEntries(all.slice(-MAX)) };
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch (e) {
    console.warn("cover not remembered:", e);
  }
}

export function clearCreatedHere(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // storage blocked: nothing was kept either
  }
}
