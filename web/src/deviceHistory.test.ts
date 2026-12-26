import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "./config";
import { clearCreatedHere, createdHere, parseCreated, rememberCreated } from "./deviceHistory";
import { knownWallet } from "./knownWallet";

const TX = "ab12".repeat(16);
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

describe("what this device remembers about lifafas made here", () => {
  it("keeps the number, cover and transaction only", () => {
    rememberCreated(12n, "diwali", TX);
    expect([...createdHere()]).toEqual([["12", { cover: "diwali", tx: TX }]]);
    expect(JSON.parse([...store.values()][0])).toEqual({ contract: config.lifafaContractId, items: { "12": { cover: "diwali", tx: TX } } });
  });
  it("no greeting is ever saved: only two places write lifafa data, and neither is given it", () => {
    const create = readFileSync("src/pages/create.ts", "utf8");
    expect(create.match(/rememberCreated\((.*?)\);/)![1]).toBe("lifafaId, cover, txHash");
    expect(create.match(/rememberPendingCreate\((.*?)\)/)![1]).not.toMatch(/greeting/);
    expect(create).not.toMatch(/localStorage|sessionStorage/);
  });
  it("Clear history on this device empties it", () => {
    rememberCreated(12n, "diwali", TX);
    clearCreatedHere();
    expect(createdHere().size).toBe(0);
    expect(store.size).toBe(0);
  });
  it("damaged, foreign or odd records are ignored; an unknown cover is Classic", () => {
    const saved = (items: unknown, contract: string = config.lifafaContractId) => JSON.stringify({ contract, items });
    expect(parseCreated("{oops").size).toBe(0);
    expect(parseCreated(null).size).toBe(0);
    expect(parseCreated(saved({ "1": { cover: "eid" } }, "CANOTHER")).size).toBe(0);
    expect([...parseCreated(saved({ "1": { cover: "<b>", tx: "javascript:x" }, "x": { cover: "eid" }, "2": null }))]).toEqual([["1", { cover: "classic", tx: undefined }]]);
  });
  it("keeps the newest 200", () => {
    for (let i = 0n; i < 205n; i++) rememberCreated(i, "eid", TX);
    expect(createdHere().size).toBe(200);
    expect(createdHere().has("4")).toBe(false);
    expect(createdHere().has("204")).toBe(true);
  });
});

describe("which wallet opens after a reload", () => {
  const app = ["@StellarWalletsKit/activeAddress", "G…"] as const;
  const passkey = ["smart-account-kit:session:lifafa:passkey", "{}"] as const;
  const known = (...items: (readonly [string, string])[]) => knownWallet({ getItem: (k) => new Map(items).get(k) ?? null });
  it("the one used last, if it is still connected", () => {
    expect(known()).toBeUndefined();
    expect(known(app)).toBe("app");
    expect(known(passkey)).toBe("passkey");
    expect(known(app, passkey, ["lifafa:wallet", "passkey"])).toBe("passkey");
    expect(known(app, passkey, ["lifafa:wallet", "app"])).toBe("app");
    expect(known(app, ["lifafa:wallet", "passkey"])).toBe("app");
    expect(known(["lifafa:wallet", "app"])).toBeUndefined();
  });
  it("uses the names the wallet libraries really use", () => {
    expect(readFileSync("node_modules/@creit.tech/stellar-wallets-kit/esm/types/storage.js", "utf8")).toContain(`"${app[0]}"`);
    expect(readFileSync("node_modules/smart-account-kit/dist/constants.js", "utf8")).toContain('"smart-account-kit:session"');
  });
});
