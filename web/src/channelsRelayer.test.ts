import { describe, expect, it, vi } from "vitest";
import { CHANNELS_TESTNET_URL, createChannelsRelayer } from "./channelsRelayer";

const HASH = "a".repeat(64);

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
}

describe("Channels relayer (testnet)", () => {
  it("send: posts func + signed auth inside params, with the Bearer key, to the testnet URL", async () => {
    const fetchFn = fakeFetch(200, { success: true, data: { hash: HASH, status: "confirmed", transactionId: "t1" }, error: null });
    const relayer = createChannelsRelayer({ apiKey: "k-test", fetchFn });
    expect(await relayer.send("FUNC", ["AUTH1", "AUTH2"])).toEqual({ success: true, hash: HASH, status: "confirmed" });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(CHANNELS_TESTNET_URL);
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer k-test");
    expect(JSON.parse(String(init?.body))).toEqual({ params: { func: "FUNC", auth: ["AUTH1", "AUTH2"] } });
  });

  it("sendXdr: posts the signed transaction XDR inside params", async () => {
    const fetchFn = fakeFetch(200, { success: true, data: { hash: HASH, status: "confirmed" } });
    await createChannelsRelayer({ apiKey: "k", fetchFn }).sendXdr("XDR==");
    expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ params: { xdr: "XDR==" } });
  });

  it("error reply: not a success, with the Channels code and message", async () => {
    const fetchFn = fakeFetch(400, { success: false, data: { code: "SIMULATION_FAILED", details: {} }, error: "sim failed" });
    expect(await createChannelsRelayer({ apiKey: "k", fetchFn }).send("F", [])).toEqual({
      success: false,
      hash: undefined,
      error: "Channels: SIMULATION_FAILED – sim failed",
    });
  });

  it("success without a hash (still pending) is not treated as done", async () => {
    const fetchFn = fakeFetch(200, { success: true, data: { hash: null, status: "pending" } });
    expect((await createChannelsRelayer({ apiKey: "k", fetchFn }).send("F", [])).success).toBe(false);
  });

  it("network failure: a simple error, no throw", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await createChannelsRelayer({ apiKey: "k", fetchFn }).send("F", [])).toEqual({
      success: false,
      error: "Channels: Failed to fetch",
    });
  });

  it("refuses to start without a key", () => {
    expect(() => createChannelsRelayer({ apiKey: "" })).toThrow(/VITE_CHANNELS_API_KEY/);
  });
});
