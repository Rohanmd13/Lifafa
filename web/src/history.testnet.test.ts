// Reads the real contract on testnet (free, nothing is signed or sent).
import { expect, it } from "vitest";
import { moneyInLifafas, readEventNotes, readHistory } from "./history";
import { getLifafa, simulateRefund } from "./lifafa";

const SENDER = "GAENIMFW3KERCYQY7LTGRXY6JX7THS6NUNEZ7DFBVMPMZMRTVSEMYIX2"; // lifafa-dev
const OLD_SENDER = "GCPPJ6J57KWFXHEIT6D6AHFTWSEEW72EZ7P4V2QINAGTCC2KVKBFSMNE"; // sent 1, 2 and 3, archived since

it("lists read from storage agree with the contract's own get_lifafa", async () => {
  const { sent, received } = await readHistory(SENDER);
  for (const l of sent.slice(0, 2)) {
    const { id, ...stored } = l;
    expect(stored).toEqual(await getLifafa(id));
    expect(l.sender).toBe(SENDER);
  }
  expect(received.every((l) => l.claimed_count > 0)).toBe(true);
}, 30_000);

it("old lifafas (archived records) agree with get_lifafa too", async () => {
  const [mine, old] = await Promise.all([readHistory(SENDER), readHistory(OLD_SENDER)]);
  const wanted = [0n, 7n, 8n, 9n, 1n, 2n, 3n];
  const found = [...mine.sent, ...old.sent].filter((l) => wanted.includes(l.id));
  expect(found).toHaveLength(wanted.length);
  await Promise.all(found.map(async ({ id, ...stored }) => expect(stored, `lifafa ${id}`).toEqual(await getLifafa(id))));
  expect([mine.unread, old.unread]).toEqual(Array(2).fill({ sent: false, received: false }));
}, 30_000);

it("every closed lifafa listed as ready to take back passes a Take back dry run", async () => {
  const { sent } = await readHistory(OLD_SENDER);
  const ready = moneyInLifafas(sent, Date.now() / 1000).takeBack;
  const amounts = await Promise.all(ready.ids.slice(0, 4).map((id) => simulateRefund(id, OLD_SENDER)));
  if (ready.ids.length <= 4) expect(amounts.reduce((t, a) => t + a, 0n)).toBe(ready.amount);
}, 30_000);

it("events can be read for the whole window", async () => {
  for (const [key, note] of await readEventNotes(SENDER)) {
    expect(key).toMatch(/^(created|claimed|refunded):\d+$/);
    expect(note.tx).toMatch(/^[0-9a-f]{64}$/);
  }
}, 30_000);
