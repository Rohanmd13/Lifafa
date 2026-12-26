// A create that was sent, remembered on this device until its ending is known.
// So that closing the page too early can't lose the link to locked money. Kept: the transaction hash,
// its end time, the total and the cover. Not kept: the greeting, the wallet, or anything about a person.

const KEY = "lifafa:pendingCreate";
export type PendingCreate = { hash: string; validUntil: number; total: string; cover: string };

export function rememberPendingCreate(p: PendingCreate): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {
    console.warn("pending create not remembered:", e);
  }
}

export function forgetPendingCreate(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // storage blocked: then nothing was remembered either
  }
}

/** Pure: only a well-formed record counts; anything else is ignored. */
export function parsePendingCreate(text: string | null): PendingCreate | undefined {
  try {
    const p = JSON.parse(text ?? "null") as Partial<PendingCreate> | null;
    if (!p || !/^[0-9a-f]{64}$/.test(String(p.hash)) || !/^\d{1,30}$/.test(String(p.total))) return undefined;
    if (!Number.isSafeInteger(p.validUntil) || typeof p.cover !== "string") return undefined;
    return { hash: p.hash!, validUntil: p.validUntil!, total: String(p.total), cover: p.cover };
  } catch {
    return undefined;
  }
}

export function loadPendingCreate(): PendingCreate | undefined {
  try {
    return parsePendingCreate(localStorage.getItem(KEY));
  } catch {
    return undefined;
  }
}
