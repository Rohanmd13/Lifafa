// Can this connected wallet claim? Checked in this order:
//   1. account exists on testnet   2. USDC trustline   3. not the sender   4. dry run: not already claimed
// Pure (no DOM, no network) so the order and messages are easy to test.
import { contractErrorName, errorText, isUserRejection } from "./lifafa";
import { TxDidNotHappenError } from "./sendTx";
import type { UsdcStatus } from "./usdc";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "./walletSync";

export type ClaimerStatus =
  | { kind: "wrongNetwork" }
  | { kind: "noAccount" }
  | { kind: "noTrustline" }
  | { kind: "isSender" }
  | { kind: "alreadyClaimed" }
  | { kind: "closedMeanwhile" } // expired or all claimed between page load and the dry run
  | { kind: "ready"; amount: bigint }
  | { kind: "unknown"; reason: string };

/** Checks 1–3 (no network call). Returns a blocker, or "dryRun" if check 4 is needed. */
export function checkBeforeDryRun(
  networkOk: boolean,
  usdc: UsdcStatus,
  claimer: string,
  sender: string,
): ClaimerStatus | "dryRun" {
  if (!networkOk) return { kind: "wrongNetwork" };
  if (usdc.kind === "noAccount") return { kind: "noAccount" };
  if (usdc.kind === "noTrustline") return { kind: "noTrustline" };
  if (claimer === sender) return { kind: "isSender" };
  return "dryRun";
}

/**
 * Check 4: turn the dry-run result into a status.
 * Error numbers are only trusted here because checks 1–3 already passed, so the USDC token
 * (whose error numbers overlap ours) has no reason to fail.
 */
export function statusFromDryRun(result: { amount: bigint } | { error: unknown }): ClaimerStatus {
  if ("amount" in result) return { kind: "ready", amount: result.amount };
  switch (contractErrorName(result.error)) {
    case "AlreadyClaimed":
      return { kind: "alreadyClaimed" };
    case "SenderCannotClaim":
      return { kind: "isSender" };
    case "Expired":
    case "AllClaimed":
      return { kind: "closedMeanwhile" };
    default:
      return { kind: "unknown", reason: errorText(result.error).slice(0, 160) };
  }
}

/** One clear sentence per case, for the claim page. */
export function claimerMessage(status: ClaimerStatus, amountText: string): string {
  switch (status.kind) {
    case "wrongNetwork":
      return "Your wallet is not on Testnet. Switch it to Testnet in your wallet settings, then reload.";
    case "noAccount":
      return "This wallet's account is not on Testnet yet. It needs some free test XLM before it can receive USDC.";
    case "noTrustline":
      return "Your wallet can't receive USDC yet. It needs a USDC trustline first (a one-time setup).";
    case "isSender":
      return "You sent this lifafa, so you can't claim from it. Share the link with your group instead.";
    case "alreadyClaimed":
      return "You already claimed your share of this lifafa.";
    case "closedMeanwhile":
      return "This lifafa just closed. Reload the page to see the latest.";
    case "ready":
      return `You can claim ${amountText} USDC.`;
    case "unknown":
      return `Could not check this wallet right now. Please reload and try again. (${status.reason})`;
  }
}

/**
 * Why a claim failed, in one sentence. Contract error names are trusted here for the same reason
 * as in statusFromDryRun: the claim button only appears after checks 1–4 passed.
 * `signed` = the wallet had already approved once, so a claim may have been sent: then never say
 * "nothing was sent". Trying again is always safe: the contract pays each wallet only once.
 */
export function claimFailureMessage(err: unknown, signed = false): string {
  if (err instanceof WalletAccountChangedError) return WALLET_CHANGED_MESSAGE;
  if (err instanceof TxDidNotHappenError) return `${err.message} You can safely try again.`;
  if (isUserRejection(err)) return signed ? "You cancelled in your wallet. You can safely try again." : "You cancelled in your wallet. Nothing was sent.";
  switch (contractErrorName(err)) {
    case "AlreadyClaimed":
      return "This wallet already claimed its share of this lifafa. Check the USDC balance in your wallet.";
    case "AllClaimed":
      return "Someone took the last share just before you. Nothing was sent.";
    case "Expired":
      return "This lifafa closed just before your claim. Nothing was sent.";
    case "SenderCannotClaim":
      return "You sent this lifafa, so you can't claim from it. Nothing was sent.";
  }
  if (signed) {
    return `Couldn't confirm your claim. Reload the page to see if your share arrived. Trying again is safe: each wallet gets one share only. (${errorText(err).slice(0, 160)})`;
  }
  return `Could not claim. Nothing was sent. Please try again. (${errorText(err).slice(0, 160)})`;
}
