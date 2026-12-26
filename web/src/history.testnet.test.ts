// Reads the real contract on testnet (free, nothing is signed or sent).
import { expect, it } from "vitest";
import { readEventNotes, readHistory } from "./history";
import { getLifafa } from "./lifafa";

const SENDER = "GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2"; // lifafa-dev

it("lists read from storage agree with the contract's own get_lifafa", async () => {
  const { sent, received } = await readHistory(SENDER);
  for (const l of sent.slice(0, 2)) {
    const { id, ...stored } = l;
    expect(stored).toEqual(await getLifafa(id));
    expect(l.sender).toBe(SENDER);
  }
  expect(received.every((l) => l.claimed_count > 0)).toBe(true);
}, 30_000);

it("events can be read for the whole window", async () => {
  for (const [key, note] of await readEventNotes(SENDER)) {
    expect(key).toMatch(/^(created|claimed|refunded):\d+$/);
    expect(note.tx).toMatch(/^[0-9a-f]{64}$/);
  }
}, 30_000);
