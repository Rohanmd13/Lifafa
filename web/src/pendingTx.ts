// "Check again": what the pages show when a sent transaction has no confirmed ending yet (sendTx.ts).
// The button only LOOKS the same transaction up. It never signs or sends anything, so nothing can
// happen twice. A normal "try again" comes back only when it is certain the first try did not happen.
import { scValToNative, type xdr } from "lifafa";
import { config } from "./config";
import { txState, type TxNotConfirmedError, type TxState } from "./sendTx";

export type PendingOptions = {
  onConfirmed: (r: { hash: string; value: bigint | undefined; feeStroops?: bigint }) => void;
  /** Certain: it did not go through. `why` is one sentence. */
  onDidNotHappen: (why: string) => void;
  look?: (hash: string, validUntil: number) => Promise<TxState>;
};

export const PENDING_MESSAGE =
  "Sent, but the network has not confirmed it yet. Please don't start again: tap Check again to see if it went through.";

const toNumber = (v?: xdr.ScVal): bigint | undefined => {
  try {
    return v === undefined ? undefined : BigInt(scValToNative(v));
  } catch {
    return undefined;
  }
};

export function showPending(
  box: HTMLElement,
  pending: Pick<TxNotConfirmedError, "hash" | "validUntil">,
  { onConfirmed, onDidNotHappen, look = txState }: PendingOptions,
): void {
  box.innerHTML = `
    <div class="pending">
      <p class="warning" data-f="text" role="status"></p>
      <button type="button" class="btn btn-wide" data-f="check">Check again</button>
      <p class="small"><a data-f="tx" target="_blank" rel="noopener">Look it up on stellar.expert</a></p>
    </div>
  `;
  const text = box.querySelector<HTMLElement>('[data-f="text"]')!;
  const button = box.querySelector<HTMLButtonElement>('[data-f="check"]')!;
  text.textContent = PENDING_MESSAGE;
  box.querySelector<HTMLAnchorElement>('[data-f="tx"]')!.href = `${config.explorerUrl}/tx/${encodeURIComponent(pending.hash)}`;

  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Checking…";
    let state: TxState | undefined;
    try {
      state = await look(pending.hash, pending.validUntil);
    } catch (e) {
      console.error(e);
    }
    if (state?.kind === "confirmed") {
      return onConfirmed({ hash: pending.hash, value: toNumber(state.returnValue), feeStroops: state.feeStroops });
    }
    if (state?.kind === "failed") return onDidNotHappen("The network ran it, but it failed.");
    if (state?.kind === "expired") return onDidNotHappen("It took too long, so it expired.");
    text.textContent = !state
      ? "Couldn't reach the network. Check your internet, then tap Check again."
      : state.kind === "waiting"
        ? "Still waiting for the network. It will be certain within a few minutes. Tap Check again shortly."
        : "This was too long ago to check here. Use the link below to see what happened.";
    button.disabled = false;
    button.textContent = "Check again";
  });
}
