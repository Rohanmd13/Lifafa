// Fee sponsorship through OpenZeppelin Stellar Channels (TESTNET instance). Step 7A: used only by the
// opt-in test `channels.testnet.test.ts`; the live app still uses the temporary fee payer until 7B.
//
// Why our own small client: the Smart Account Kit 0.11.1 has a RelayerClient, but it is made for a
// relayer PROXY (a server of your own): it sends no API key and posts `{func, auth}`. Channels needs
// `Authorization: Bearer <key>` and a body wrapped in `params`. Lifafa runs no server, so this file
// talks to Channels directly from the browser, with the same two methods the kit calls.
//
// What is sent (public data only):
// - send(func, auth): the contract call and the user's SIGNED authorization entries. Channels puts
//   them in a transaction from one of its channel accounts, and its fund account pays the fee with a
//   fee bump. The signatures cover the call and its arguments, so Channels can't change them.
// - sendXdr(xdr): a whole transaction the user already signed; Channels only wraps it in a fee bump.
//
// The API key: ONE testnet-only project key (VITE_CHANNELS_API_KEY). Anything in a static site can be
// read in the browser, which is acceptable for a free testnet key only, never for mainnet.

import type { KitRelayer, RelayerResponse } from "./tempRelayer";

export const CHANNELS_TESTNET_URL = "https://channels.openzeppelin.com/testnet/";

export interface ChannelsOptions {
  apiKey: string;
  url?: string;
  /** Lets tests pass a fake. */
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

type ChannelsReply = {
  success?: boolean;
  data?: { hash?: string | null; status?: string; transactionId?: string; code?: string } | null;
  error?: string | null;
};

export function createChannelsRelayer(o: ChannelsOptions): KitRelayer {
  if (!o.apiKey) throw new Error("Channels API key missing (VITE_CHANNELS_API_KEY).");
  const url = o.url ?? CHANNELS_TESTNET_URL;
  const fetchFn = o.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const timeoutMs = o.timeoutMs ?? 90_000;

  async function post(params: Record<string, unknown>): Promise<RelayerResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${o.apiKey}` },
        body: JSON.stringify({ params }),
        signal: controller.signal,
      });
      let reply: ChannelsReply = {};
      try {
        reply = (await res.json()) as ChannelsReply;
      } catch {
        // not JSON: handled below
      }
      if (res.ok && reply.success === true && reply.data?.hash) {
        return { success: true, hash: reply.data.hash, status: reply.data.status };
      }
      const code = reply.data?.code ?? `HTTP ${res.status}`;
      return { success: false, hash: reply.data?.hash ?? undefined, error: `Channels: ${code}${reply.error ? ` – ${reply.error}` : ""}` };
    } catch (e) {
      const aborted = e instanceof Error && e.name === "AbortError";
      return { success: false, error: aborted ? "Channels: no answer in time" : `Channels: ${e instanceof Error ? e.message : String(e)}` };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    send: (func, auth) => post({ func, auth }),
    sendXdr: (tx) => post({ xdr: typeof tx === "string" ? tx : (tx as { toXDR(): string }).toXDR() }),
  };
}
