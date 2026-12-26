// Who pays the network fee (step 7B). Lifafa runs no server and holds no keys.
//
// SPONSOR = OpenZeppelin Stellar Channels, TESTNET instance (channelsRelayer.ts), with ONE project
// testnet key from VITE_CHANNELS_API_KEY (visible in the browser: acceptable for a free testnet key only).
//
// Passkey wallets (wallet creation + claim):  send(func, auth)
//   Channels builds the transaction from ITS OWN channel account, and its fund account pays with a
//   fee bump. The user signed only the authorization for that exact call.
//   If Channels fails → TESTNET-ONLY backup: the temporary in-browser fee payer (Friendbot test XLM,
//   tempRelayer.ts). It does not exist on mainnet.
//
// Classic wallets (Freighter/Varial, xBull, LOBSTR) claim:  sendXdr(signed tx)
//   The user signs the whole transaction (their account is its source); Channels only wraps it in a
//   fee bump and pays. Channels' rules, checked on testnet 2026-12-15:
//   - valid for at most 60 s ahead (300 s / 120 s → TIMEBOUNDS_TOO_FAR, 60 s → accepted), so sponsored
//     classic claims use a short window (SPONSORED_WINDOW_SECONDS, on the network's clock);
//   - "transaction fee must be equal to the resource fee" (FEE_MISMATCH), i.e. NO inclusion fee.
//   Because of that second rule, the network would refuse the sponsored version if WE sent it. So if
//   there is no key, Channels is down, or it says no (FEE_LIMIT_EXCEEDED, POOL_CAPACITY, any error),
//   the page first explains why, then the wallet signs a NORMAL claim once more, sent through Stellar
//   RPC: the user pays their own fee (SOW fallback). Without a key there is only one, normal signature.

import { createChannelsRelayer } from "./channelsRelayer";
import { createTempRelayer, type KitRelayer, type RelayerResponse } from "./tempRelayer";

export type FeePaidBy = "sponsor" | "you" | "testnetBackup";

/** Seconds a sponsored classic claim stays valid (Channels' limit is 60; leave room for clock drift). */
export const SPONSORED_WINDOW_SECONDS = 50;

/** The testnet Channels key baked into this build (public; testnet only). Empty when not set. */
export function channelsKey(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return (env?.VITE_CHANNELS_API_KEY ?? "").trim();
}

/** "?sponsor=off" in the link turns the sponsor off for this page (to test the self-paid / backup paths). */
export function sponsorSwitchedOff(search: string): boolean {
  return new URLSearchParams(search).get("sponsor") === "off";
}

/** The sponsor for this page, or null (no key, or ?sponsor=off). */
export function makeSponsor(key: string = channelsKey(), search: string = globalThis.location?.search ?? ""): KitRelayer | null {
  if (!key || sponsorSwitchedOff(search)) return null;
  return createChannelsRelayer({ apiKey: key });
}

// ---------- last fee, for the page and ?debug=1 ----------

export interface FeeNote {
  paidBy: FeePaidBy;
  /** Stroops the user paid (self-paid only). */
  feeStroops?: bigint;
  /** Why the sponsor wasn't used, e.g. "Channels: POOL_CAPACITY" or "no sponsor key". */
  why?: string;
}

const listeners: ((n: FeeNote) => void)[] = [];
/** Lets the ?debug=1 line show the last fee. */
export function onFeeNote(fn: (n: FeeNote) => void): void {
  listeners.push(fn);
}
export function reportFee(n: FeeNote): void {
  listeners.forEach((fn) => fn(n));
}

/** XLM with up to 7 decimals, trailing zeros removed (e.g. 983272n → "0.0983272"). */
export function formatXlm(stroops: bigint): string {
  const whole = stroops / 10_000_000n;
  const frac = (stroops % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

/** The short line shown after a claim. */
export function feeLine(n: FeeNote): string {
  switch (n.paidBy) {
    case "sponsor":
      return "Network fee paid by Lifafa's sponsor.";
    case "testnetBackup":
      return "Network fee paid by Lifafa's TESTNET-only backup payer (the sponsor was unavailable).";
    case "you":
      return n.feeStroops !== undefined
        ? `You paid the network fee (${formatXlm(n.feeStroops)} XLM).`
        : "You paid the network fee.";
  }
}

/** The sponsor's problem in plain words (the exact code stays on the ?debug=1 line). */
export function sponsorReason(why: string): string {
  if (/FEE_LIMIT_EXCEEDED/.test(why)) return "its free allowance is used up for now";
  if (/POOL_CAPACITY|RELAYER_UNAVAILABLE|WAIT_TIMEOUT/.test(why)) return "it is busy right now";
  if (/took longer/.test(why)) return "your wallet approval took longer than about a minute";
  if (/no sponsor key/.test(why)) return "it isn't set up on this site";
  return "it couldn't take this one right now";
}

/** Shown BEFORE the wallet asks a second time (classic wallets): never two signatures without a reason. */
export function secondSignatureMessage(why: string): string {
  return (
    `Lifafa's fee sponsor couldn't send your claim: ${sponsorReason(why)}. ` +
    "Your wallet will ask you to approve once more; this time you pay the small network fee yourself " +
    "(usually under 0.01 XLM). Approving again is safe: each wallet gets one share only."
  );
}

/** One line for ?debug=1. */
export function feeDebugText(n: FeeNote): string {
  const fee = n.feeStroops !== undefined ? ` ${formatXlm(n.feeStroops)} XLM` : "";
  return `${n.paidBy}${fee}${n.why ? ` (${n.why})` : ""}`;
}

// ---------- classic wallets ----------

export interface ClassicSubmitDeps {
  /** The user-signed transaction, base64 XDR. */
  signedXdr: string;
  sponsor: Pick<KitRelayer, "sendXdr"> | null;
  /** Why, when sponsor is null (default "no sponsor key"). */
  noSponsorWhy?: string;
  /** Normal submission through Stellar RPC (the user's account pays); gets the reason. Returns the tx hash. */
  sendSelf: (why: string) => Promise<string>;
}

export type ClassicSubmitResult = { hash: string; paidBy: "sponsor" | "you"; why?: string };

/** Sponsor first; on ANY sponsor problem, the same signed transaction is sent normally (user pays). */
export async function submitClassic(d: ClassicSubmitDeps): Promise<ClassicSubmitResult> {
  let why = d.noSponsorWhy ?? "no sponsor key";
  if (d.sponsor) {
    let r: RelayerResponse;
    try {
      r = await d.sponsor.sendXdr(d.signedXdr);
    } catch (e) {
      r = { success: false, error: `Channels: ${e instanceof Error ? e.message : String(e)}` };
    }
    if (r.success && r.hash) return { hash: r.hash, paidBy: "sponsor" };
    why = r.error ?? "sponsor refused";
    console.warn("fee sponsor not used, sending normally (you pay the fee):", why);
  }
  return { hash: await d.sendSelf(why), paidBy: "you", why };
}

// ---------- passkey wallets ----------

/** A relayer for the Smart Account Kit: sponsor first, TESTNET-ONLY backup second. Remembers who paid. */
export interface PasskeyRelayer extends KitRelayer {
  readonly lastPaidBy: FeePaidBy | undefined;
  readonly lastWhy: string | undefined;
}

export function createPasskeyRelayer(sponsor: KitRelayer | null, testnetBackup: KitRelayer): PasskeyRelayer {
  let lastPaidBy: FeePaidBy | undefined;
  let lastWhy: string | undefined;
  const run = async (viaSponsor: (() => Promise<RelayerResponse>) | null, viaBackup: () => Promise<RelayerResponse>) => {
    lastPaidBy = undefined;
    lastWhy = sponsor ? undefined : "no sponsor key";
    if (viaSponsor) {
      let r: RelayerResponse;
      try {
        r = await viaSponsor();
      } catch (e) {
        r = { success: false, error: `Channels: ${e instanceof Error ? e.message : String(e)}` };
      }
      if (r.success && r.hash) {
        lastPaidBy = "sponsor";
        return r;
      }
      lastWhy = r.error ?? "sponsor refused";
      console.warn("fee sponsor failed, using the TESTNET-ONLY backup payer:", lastWhy);
    }
    // TESTNET-ONLY: the temporary Friendbot-funded fee payer. Never on mainnet.
    const b = await viaBackup();
    if (b.success) lastPaidBy = "testnetBackup";
    return b;
  };
  return {
    get lastPaidBy() {
      return lastPaidBy;
    },
    get lastWhy() {
      return lastWhy;
    },
    send: (func, auth) => run(sponsor ? () => sponsor.send(func, auth) : null, () => testnetBackup.send(func, auth)),
    sendXdr: (tx) => run(sponsor ? () => sponsor.sendXdr(tx) : null, () => testnetBackup.sendXdr(tx)),
  };
}

let shared: PasskeyRelayer | undefined;
/** The page's passkey relayer: Channels, else the TESTNET-ONLY temporary fee payer. */
export function getPasskeyRelayer(): PasskeyRelayer {
  return (shared ??= createPasskeyRelayer(makeSponsor(), createTempRelayer()));
}

/** True when this page has a sponsor (then no Friendbot test XLM is fetched up front). */
export function sponsorConfigured(): boolean {
  return makeSponsor() !== null;
}
