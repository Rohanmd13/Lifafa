// Can this connected wallet take back a closed lifafa's unclaimed money ("Take back")?
// Checked in this order:
//   1. on testnet   2. is it the sender?   3. account + USDC trustline (to receive the money)   4. dry run
// Pure (no DOM, no network) so the order and messages are easy to test.
// The contract enforces the real rules itself: refund() needs the sender's signature and always pays
// the sender, so this only decides what the page shows.
import { contractErrorName, errorText, isUserRejection } from "./lifafa";
import { TxDidNotHappenError } from "./sendTx";
import type { UsdcStatus } from "./usdc";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "./walletSync";

export type TakeBackStatus =
  | { kind: "wrongNetwork" }
  | { kind: "notSender" }
  | { kind: "noAccount" }
  | { kind: "noTrustline" }
  | { kind: "tooEarly" }
  | { kind: "alreadyTakenBack" }
  | { kind: "nothingLeft" }
  | { kind: "ready"; amount: bigint }
  | { kind: "unknown"; reason: string };

/** Checks 1–3 (no network call). Returns a blocker, or "dryRun" if check 4 is needed. */
export function checkTakeBack(
  networkOk: boolean,
  usdc: UsdcStatus,
  wallet: string,
  sender: string,
): TakeBackStatus | "dryRun" {
  if (!networkOk) return { kind: "wrongNetwork" };
  if (wallet !== sender) return { kind: "notSender" };
  if (usdc.kind === "noAccount") return { kind: "noAccount" };
  if (usdc.kind === "noTrustline") return { kind: "noTrustline" };
  return "dryRun";
}

/** Check 4: turn the refund dry-run result into a status. */
export function takeBackFromDryRun(result: { amount: bigint } | { error: unknown }): TakeBackStatus {
  if ("amount" in result) return { kind: "ready", amount: result.amount };
  switch (contractErrorName(result.error)) {
    case "RefundTooEarly":
      return { kind: "tooEarly" };
    case "AlreadyRefunded":
      return { kind: "alreadyTakenBack" };
    case "NothingToRefund":
      return { kind: "nothingLeft" };
    default:
      return { kind: "unknown", reason: errorText(result.error).slice(0, 160) };
  }
}

/** One clear sentence per case. */
export function takeBackMessage(status: TakeBackStatus, amountText = ""): string {
  switch (status.kind) {
    case "wrongNetwork":
      return "Your wallet is not on Testnet. Switch it to Testnet in your wallet settings, then reload.";
    case "notSender":
      return "This wallet didn't send this lifafa. Only the sender's wallet can take the money back.";
    case "noAccount":
      return "This wallet's account is not on Testnet any more, so it can't receive the money yet.";
    case "noTrustline":
      return "Your wallet can't receive USDC right now. Add the USDC trustline again, then reload.";
    case "tooEarly":
      return "This lifafa is still open. You can take back what is left after it closes.";
    case "alreadyTakenBack":
      return "You already took back the unclaimed money.";
    case "nothingLeft":
      return "Every share was claimed, so there is nothing to take back.";
    case "ready":
      return `You sent this lifafa. ${amountText} USDC was not claimed.`;
    case "unknown":
      return `Could not check this lifafa right now. Please reload and try again. (${status.reason})`;
  }
}

/**
 * Why taking back failed. `signed` = the wallet had already approved, so the transaction may have
 * been sent: then never say "nothing was sent".
 */
export function takeBackFailureMessage(err: unknown, signed: boolean): string {
  if (err instanceof WalletAccountChangedError) return WALLET_CHANGED_MESSAGE;
  if (err instanceof TxDidNotHappenError) return `${err.message} Your money is still in the lifafa, so you can safely try again.`;
  if (!signed && isUserRejection(err)) return "You cancelled in your wallet. Nothing was sent.";
  const refused = takeBackFromDryRun({ error: err });
  if (refused.kind !== "unknown") return takeBackMessage(refused);
  const why = errorText(err).slice(0, 160);
  return signed
    ? `The network did not confirm it. Reload the page to see if the money came back before trying again. (${why})`
    : `Could not take the money back. Nothing was sent. Please try again. (${why})`;
}
