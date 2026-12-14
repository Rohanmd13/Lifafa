// Claim a lifafa share with the passkey ("fingerprint") wallet.
//
//   1. Dry run of `claim(lifafa_id, claimer = the C... wallet)` on testnet. If the contract would
//      refuse (already claimed, empty, expired…), we say so BEFORE asking for the fingerprint.
//   2. The fingerprint / Face ID signs the wallet's approval (an "authorization entry").
//      Nothing else is signed by the passkey.
//   3. The sponsor (OZ Channels, feeSponsor.ts) builds the transaction from its own account and pays
//      the fee with a fee bump. Only if it fails: the TESTNET-ONLY temporary fee payer (tempRelayer.ts).
//   4. We read the amount paid and the wallet's new USDC balance.
// The Lifafa contract is unchanged: `claimer.require_auth()` works the same for a C... wallet.

import { Address, xdr } from "lifafa";
import { claimedAmount, contractErrorName, prepareClaimCall, type ClaimCall } from "./lifafa";
import { getPasskeyKit, lastPromptDuration, passkeyProblem, resetPromptTiming, webAuthnErrorName } from "./passkeyWallet";
import { FeePayerError, FUNDING_FAILED_MESSAGE, getFeePayerAddress } from "./tempFeePayer";
import type { KitRelayer } from "./tempRelayer";
import { getPasskeyRelayer, sponsorConfigured, type FeePaidBy } from "./feeSponsor";
import { getUsdcBalance } from "./usdc";

export type ClaimProblem =
  | "alreadyClaimed"
  | "closed"
  | "cancelled"
  | "funding"
  | "network"
  | "rejected"
  | "notConnected";

export type PasskeyClaimOutcome =
  | { ok: true; amount: bigint; txHash: string; balance?: bigint; paidBy?: FeePaidBy; why?: string }
  | { ok: false; problem: ClaimProblem; message: string; errorName?: string; promptMs?: number };

export const CLAIM_MESSAGES: Record<ClaimProblem, string> = {
  alreadyClaimed: "This wallet already claimed its share of this lifafa. Nothing was sent.",
  closed: "This lifafa is empty or has expired, so there's nothing left to claim. Nothing was sent.",
  cancelled: "The fingerprint step was cancelled, so nothing was sent. Tap \"Claim my share\" to try again.",
  funding: FUNDING_FAILED_MESSAGE,
  network:
    "Couldn't reach Stellar testnet. Check your internet, then reload the page to see if your share arrived.",
  rejected: "The Lifafa contract didn't accept this claim. Nothing was sent.",
  notConnected: "Open your fingerprint wallet first, then tap \"Claim my share\".",
};

/** Our wallets are made with one rule (number 0) whose signer is the passkey. A claim needs
 *  the wallet's approval for exactly one call (Lifafa `claim`), so it is signed under rule 0. */
const DEFAULT_RULE = [0];

export interface PasskeyClaimDeps {
  kit: () => { contractId: string | undefined; signAuthEntry(entry: string, o: { contextRuleIds: number[] }): Promise<string> };
  prepareClaim: (lifafaId: bigint, claimer: string) => Promise<ClaimCall>;
  /** Sends the call; may say who paid (feeSponsor.ts). */
  relayer: KitRelayer & { readonly lastPaidBy?: FeePaidBy; readonly lastWhy?: string };
  prefund: () => Promise<unknown>;
  claimedAmount: (txHash: string) => Promise<bigint>;
  balanceOf: (address: string) => Promise<bigint>;
  /** How long the last passkey prompt took (default: the real timer in passkeyWallet.ts). */
  promptMs?: () => number | undefined;
}

/** Contract refusals (from a dry run) → a problem. Undefined when it was not the contract. */
export function contractRefusal(err: unknown): ClaimProblem | undefined {
  switch (contractErrorName(err)) {
    case "AlreadyClaimed":
      return "alreadyClaimed";
    case "AllClaimed":
    case "Expired":
      return "closed";
    case undefined:
      return undefined;
    default:
      return "rejected"; // e.g. NotFound, SenderCannotClaim
  }
}

/** True for an authorization entry that the given address must sign. */
function isFor(entryB64: string, address: string): boolean {
  const creds = xdr.SorobanAuthorizationEntry.fromXDR(entryB64, "base64").credentials();
  if (creds.switch() !== xdr.SorobanCredentialsType.sorobanCredentialsAddress()) return false;
  return Address.fromScAddress(creds.address().address()).toString() === address;
}

const fail = (problem: ClaimProblem): PasskeyClaimOutcome => ({ ok: false, problem, message: CLAIM_MESSAGES[problem] });

export function createPasskeyClaimer(deps: PasskeyClaimDeps) {
  return async function claim(lifafaId: bigint): Promise<PasskeyClaimOutcome> {
    const wallet = deps.kit().contractId;
    if (!wallet) return fail("notConnected");

    // Get test XLM for the fee in the background, while the dry run and fingerprint happen.
    const funding = deps.prefund().then(
      () => undefined,
      (e: unknown) => e,
    );

    // 1. Dry run: will the contract accept this wallet's claim?
    let call: ClaimCall;
    try {
      call = await deps.prepareClaim(lifafaId, wallet);
    } catch (err) {
      console.warn("passkey claim dry run:", err);
      return fail(contractRefusal(err) ?? "network");
    }

    // 2. Fingerprint signs the wallet's approval.
    let signedAuth: string[];
    resetPromptTiming();
    try {
      const kit = deps.kit();
      signedAuth = [];
      for (const entry of call.auth) {
        signedAuth.push(isFor(entry, wallet) ? await kit.signAuthEntry(entry, { contextRuleIds: DEFAULT_RULE }) : entry);
      }
    } catch (err) {
      console.warn("passkey claim signing:", err);
      const { problem } = passkeyProblem(err);
      const out = fail(problem === "cancelled" ? "cancelled" : problem === "network" ? "network" : "rejected");
      const name = webAuthnErrorName(err);
      const ms = (deps.promptMs ?? lastPromptDuration)();
      return out.ok ? out : { ...out, ...(name ? { errorName: name } : {}), ...(ms !== undefined ? { promptMs: ms } : {}) };
    }

    // 3. Fee payer pays; sent to testnet.
    const sent = await deps.relayer.send(call.func, signedAuth);
    if (!sent.success || !sent.hash) {
      console.warn("passkey claim submit:", sent.error);
      if ((await funding) instanceof FeePayerError) return fail("funding");
      // Find out why with a fresh dry run (e.g. someone took the last share a moment ago).
      try {
        await deps.prepareClaim(lifafaId, wallet);
      } catch (err) {
        const refusal = contractRefusal(err);
        if (refusal) return fail(refusal);
      }
      return fail(/refused the transaction|FAILED/.test(sent.error ?? "") ? "rejected" : "network");
    }

    // 4. What arrived. (If these reads fail, the claim still worked.)
    const amount = await deps.claimedAmount(sent.hash).catch(() => call.amount);
    const balance = await deps.balanceOf(wallet).catch(() => undefined);
    return { ok: true, amount, txHash: sent.hash, balance, paidBy: deps.relayer.lastPaidBy, why: deps.relayer.lastWhy };
  };
}

// The app's passkey claim: the shared kit; fees by the sponsor, else the TESTNET-ONLY temporary fee payer.
export const claimWithPasskey = createPasskeyClaimer({
  kit: getPasskeyKit,
  prepareClaim: prepareClaimCall,
  relayer: getPasskeyRelayer(),
  // TESTNET-ONLY backup: fetch Friendbot test XLM up front only when there is no sponsor.
  prefund: () => (sponsorConfigured() ? Promise.resolve() : getFeePayerAddress()),
  claimedAmount,
  balanceOf: getUsdcBalance,
});
