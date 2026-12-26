// Passkey ("Claim with fingerprint") wallets, built on the Smart Account Kit.
//
// - Create: the phone/laptop asks for fingerprint / Face ID / Windows Hello and makes a passkey.
//   The passkey's secret never leaves the device. A small smart-wallet contract (C...) is then
//   put on testnet, with that passkey as its owner. The temporary fee payer pays the fee.
// - Reconnect: "I already have a Lifafa wallet" opens the wallet made earlier. If this browser has no
//   record of it (data cleared, new browser, passkey synced from another device), it is found again
//   from the passkey and public chain data (walletRecovery.ts), with the same single prompt.
//
// What is saved in this browser (localStorage, key "lifafa:passkey..."): only public data:
// the passkey's ID and PUBLIC key, the wallet's C... address, and its creation transaction.
// Nothing is sent to any server except Stellar testnet RPC/Horizon (public chain data).
// The kit's indexer is OFF (config.passkey.indexerUrl = false).
//
// The passkey is tied to the site's hostname (the kit uses location.hostname when no rpId is set):
// your own computer while developing, the fixed Vercel address later.

import {
  LocalStorageAdapter,
  SmartAccountKit,
  type SmartAccountConfig,
} from "smart-account-kit";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { config } from "./config";
import { addRecoveryHint, RecoveryStorage } from "./walletRecovery";
import { FeePayerError, FUNDING_FAILED_MESSAGE, getFeePayerAddress } from "./tempFeePayer";
import { installTempRelayer } from "./tempRelayer";
import { getPasskeyRelayer, sponsorConfigured } from "./feeSponsor";

export type PasskeyWallet = { contractId: string; credentialId: string };

export type PasskeyProblem =
  | "cancelled"
  | "unsupported"
  | "funding"
  | "network"
  | "deploy"
  | "notFound"
  | "otherBrowser"
  | "unknown";

export type PasskeyOutcome =
  | { ok: true; wallet: PasskeyWallet }
  | { ok: false; problem: PasskeyProblem; message: string; contractId?: string; errorName?: string; promptMs?: number };

/** Simple words for each problem. */
export const PASSKEY_MESSAGES: Record<PasskeyProblem, string> = {
  cancelled: "The fingerprint step was cancelled, so nothing changed. Tap the button to try again.",
  unsupported:
    "This browser can't use fingerprint wallets. Open this link in Chrome (Android) or Safari (iPhone), " +
    "not inside WhatsApp or Telegram, or use a wallet you already have.",
  funding: FUNDING_FAILED_MESSAGE,
  network: "Couldn't reach Stellar testnet. Check your internet and try again.",
  deploy:
    "Your fingerprint was saved, but setting up the wallet didn't finish. " +
    "Tap \"I'm new: make a wallet\" again to finish it.",
  notFound:
    "No Lifafa wallet was found for that fingerprint. If you haven't made one yet, tap \"I'm new: make a wallet\".",
  otherBrowser:
    "Your Lifafa wallet exists, but it couldn't be opened here right now. Please try again in a minute. " +
    "If it still doesn't open, open this link in the browser where you made the wallet.",
  unknown: "Something went wrong. Please try again.",
};

/** The parts of the Smart Account Kit we use (lets tests pass a fake). */
export type PasskeyKit = Pick<SmartAccountKit, "createWallet" | "connectWallet"> & {
  credentials: Pick<SmartAccountKit["credentials"], "getAll" | "deploy">;
};

export interface PasskeyDeps {
  kit: () => PasskeyKit;
  supported: () => boolean;
  /** Starts getting test XLM for the fee payer (runs while the fingerprint prompt is open). */
  prefund: () => Promise<unknown>;
  /** How long the last passkey prompt took (default: the real timer above). */
  promptMs?: () => number | undefined;
}

// ---------- How long the last fingerprint / Face ID call took ----------
// Phone check (step 6): in Telegram's browser on iPhone, the call fails with NotAllowedError almost
// at once, because iOS never shows the Face ID sheet. A real cancel takes longer (the person has to
// see the sheet and tap Cancel). browserCheck.ts uses this time to tell the two apart.
let lastPromptMs: number | undefined;

/** Milliseconds the last passkey call took (undefined if none ran since the last reset). */
export function lastPromptDuration(): number | undefined {
  return lastPromptMs;
}

/** Forget the last time; call before a new attempt, so an old time is never reused. */
export function resetPromptTiming(): void {
  lastPromptMs = undefined;
}

/** Runs one browser passkey call and remembers how long it took (success or failure). */
export async function timedPrompt<T>(call: () => Promise<T>, now: () => number = () => performance.now()): Promise<T> {
  const start = now();
  try {
    return await call();
  } finally {
    lastPromptMs = now() - start;
  }
}

/** True when this browser can make and use passkeys at all. */
export function passkeysSupported(): boolean {
  const w = globalThis as { PublicKeyCredential?: unknown; isSecureContext?: boolean };
  return typeof w.PublicKeyCredential === "function" && w.isSecureContext === true;
}

/** Builds the kit for testnet. `overrides` are only for tests. */
export function makePasskeyKit(overrides: Partial<SmartAccountConfig> = {}): SmartAccountKit {
  // Wallet storage that can also hold in-memory recovery hints (walletRecovery.ts).
  const storage = new RecoveryStorage(overrides.storage ?? new LocalStorageAdapter("lifafa:passkey"));
  const browserWebAuthn = overrides.webAuthn ?? { startRegistration, startAuthentication };
  let kit: SmartAccountKit | undefined;
  kit = new SmartAccountKit({
    rpcUrl: config.rpcUrl,
    networkPassphrase: config.networkPassphrase,
    ...config.passkey,
    ...overrides,
    storage,
    webAuthn: {
      startRegistration: (options) => timedPrompt(() => browserWebAuthn.startRegistration(options)),
      // Right after the fingerprint: if this browser doesn't know that passkey's wallet, find it
      // from public chain data (step 5: reconnect after browser data was cleared).
      startAuthentication: async (options) => {
        const response = await timedPrompt(() => browserWebAuthn.startAuthentication(options));
        if (kit) await addRecoveryHint(storage, response.id, kit.deployerPublicKey);
        return response;
      },
    },
  });
  // Fees: OZ Channels (sponsor) first; the TESTNET-ONLY temporary fee payer only if Channels fails (feeSponsor.ts).
  installTempRelayer(kit, getPasskeyRelayer());
  return kit;
}

let sharedKit: SmartAccountKit | undefined;
/** One kit for the whole page. The claim step (step 4) signs with this same kit. */
export function getPasskeyKit(): SmartAccountKit {
  return (sharedKit ??= makePasskeyKit());
}

export function errorName(e: unknown): string {
  return e instanceof Error || (e && typeof e === "object" && "name" in e) ? String((e as Error).name) : "";
}

/** The browser's own error name, also when the kit wrapped it (cause). Undefined for plain errors. */
export function webAuthnErrorName(err: unknown): string | undefined {
  const names = [errorName(err), errorName((err as { cause?: unknown })?.cause)];
  const dom = ["NotAllowedError", "AbortError", "NotSupportedError", "SecurityError", "InvalidStateError"];
  return names.find((n) => dom.includes(n)) ?? names.find((n) => n.endsWith("Error") && n !== "Error");
}

/** Sort any error from the kit, the browser or the network into one simple problem. */
export function passkeyProblem(err: unknown): { problem: PasskeyProblem; contractId?: string } {
  const e = err as { name?: string; message?: string; code?: unknown; cause?: unknown; context?: { contractId?: unknown } };
  const names = [errorName(e), errorName(e?.cause)];
  const text = `${e?.message ?? ""} ${String(e?.code ?? "")}`;

  if (err instanceof FeePayerError) return { problem: "funding" };
  if (names.some((n) => n === "NotAllowedError" || n === "AbortError") || /CEREMONY_ABORTED|WEBAUTHN_CANCELLED/.test(text)) {
    return { problem: "cancelled" };
  }
  if (names.some((n) => n === "NotSupportedError" || n === "SecurityError") || /not supported|WEBAUTHN_NOT_SUPPORTED/i.test(text)) {
    return { problem: "unsupported" };
  }
  if (names[0] === "WalletProvenanceError") {
    const id = e?.context?.contractId;
    return { problem: "otherBrowser", contractId: typeof id === "string" ? id : undefined };
  }
  if (/not found on-chain|may not have been deployed/i.test(text)) return { problem: "notFound" };
  if (/failed to fetch|network|timeout|timed out|ECONN|ENOTFOUND/i.test(text)) return { problem: "network" };
  return { problem: "unknown" };
}

/** `errName`: the browser's error name (e.g. NotAllowedError), for the in-app check and ?debug=1. */
function fail(problem: PasskeyProblem, contractId?: string, errName?: string): PasskeyOutcome {
  const out: PasskeyOutcome & { ok: false } = { ok: false, problem, message: PASSKEY_MESSAGES[problem], contractId };
  if (errName) out.errorName = errName;
  return out;
}

export function createPasskeyWallets(deps: PasskeyDeps) {
  const promptMs = deps.promptMs ?? lastPromptDuration;
  /** Adds how long the passkey prompt took (when one ran), for the in-app browser check. */
  const timed = (out: PasskeyOutcome): PasskeyOutcome => {
    const ms = promptMs();
    return !out.ok && ms !== undefined ? { ...out, promptMs: ms } : out;
  };

  /** Silent: the wallet this browser used last (no prompt). Null if none. */
  async function restore(): Promise<PasskeyWallet | null> {
    if (!deps.supported()) return null;
    try {
      const r = await deps.kit().connectWallet();
      return r ? { contractId: r.contractId, credentialId: r.credentialId } : null;
    } catch (err) {
      console.warn("passkey restore:", err);
      return null;
    }
  }

  /** "I'm new: make a wallet": make a passkey and its wallet (or finish/reuse this browser's one). */
  async function create(): Promise<PasskeyOutcome> {
    if (!deps.supported()) return fail("unsupported");
    resetPromptTiming();
    // Get test XLM in parallel with the fingerprint prompt. The prompt must start right away,
    // inside the tap (iPhones refuse a prompt that comes after a slow network call).
    const funding = deps.prefund().then(
      () => undefined,
      (e: unknown) => e,
    );
    try {
      const kit = deps.kit();
      const local = await kit.credentials.getAll();

      // Already made one in this browser? Reuse it, never make a second wallet by accident.
      const deployed = local.find((c) => c.deploymentStatus === "deployed");
      if (deployed) {
        const r = await kit.connectWallet({ credentialId: deployed.credentialId });
        if (r) return { ok: true, wallet: { contractId: r.contractId, credentialId: r.credentialId } };
      }
      // Fingerprint saved earlier but the wallet setup didn't finish? Finish it (no new prompt).
      const unfinished = local.find((c) => c.deploymentStatus !== "deployed");
      if (unfinished) {
        const d = await kit.credentials.deploy(unfinished.credentialId, { autoSubmit: true });
        if (!d.submitResult?.success) return (await funding) instanceof FeePayerError ? fail("funding") : fail("deploy");
        const r = await kit.connectWallet({ credentialId: unfinished.credentialId }); // saves the session
        return { ok: true, wallet: { contractId: r?.contractId ?? d.contractId, credentialId: unfinished.credentialId } };
      }

      const result = await kit.createWallet("Lifafa", "Lifafa wallet", { autoSubmit: true });
      if (result.submitResult?.success) {
        return { ok: true, wallet: { contractId: result.contractId, credentialId: result.credentialId } };
      }
      console.warn("passkey wallet deploy failed:", result.submitResult?.error);
      return (await funding) instanceof FeePayerError ? fail("funding") : fail("deploy");
    } catch (err) {
      console.warn("passkey create:", err);
      if ((await funding) instanceof FeePayerError) return fail("funding");
      const { problem } = passkeyProblem(err);
      return timed(fail(problem === "unknown" || problem === "notFound" ? "deploy" : problem, undefined, webAuthnErrorName(err)));
    }
  }

  /** "I already have a Lifafa wallet": open the wallet made earlier (asks for the fingerprint if needed).
   *  `fresh`: always ask, so another wallet can be chosen. */
  async function reconnect(fresh = false): Promise<PasskeyOutcome> {
    if (!deps.supported()) return fail("unsupported");
    resetPromptTiming();
    try {
      const r = await deps.kit().connectWallet(fresh ? { fresh: true } : { prompt: true });
      if (r) return { ok: true, wallet: { contractId: r.contractId, credentialId: r.credentialId } };
      return fail("notFound");
    } catch (err) {
      console.warn("passkey reconnect:", err);
      const { problem, contractId } = passkeyProblem(err);
      return timed(fail(problem, contractId, webAuthnErrorName(err)));
    }
  }

  return { restore, create, reconnect };
}

/** Closes the wallet on this page and forgets it was open. The passkey itself stays on the device. */
export async function closePasskeyWallet(): Promise<void> {
  await getPasskeyKit().disconnect();
}

// The app's passkey wallets: real kit, real browser check, temporary Friendbot fee payer.
export const passkeyWallets = createPasskeyWallets({
  kit: getPasskeyKit,
  supported: passkeysSupported,
  // TESTNET-ONLY backup: fetch Friendbot test XLM up front only when there is no sponsor.
  prefund: () => (sponsorConfigured() ? Promise.resolve() : getFeePayerAddress()),
});
