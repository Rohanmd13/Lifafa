// "Are you the sender?" box, shown on a closed lifafa that still has unclaimed money.
// Connect a wallet; only the sender's wallet gets the "Take back N USDC" button.
// The sender signs the contract's refund() and pays the small network fee (the SOW sponsors only
// wallet creation and claims). The contract can only pay the original sender.
import { feeLine, reportFee } from "./feeSponsor";
import { formatUsdc } from "./format";
import { refundLifafa, simulateRefund, type RefundResult } from "./lifafa";
import { setBusy, setSigning } from "./loading";
import { actionOutline, lineOutline } from "./outlines";
import { showPending } from "./pendingTx";
import { TxNotConfirmedError } from "./sendTx";
import { successPanel } from "./success";
import {
  checkTakeBack,
  takeBackFailureMessage,
  takeBackFromDryRun,
  takeBackMessage,
  type TakeBackStatus,
} from "./takeBackCheck";
import { mountWalletCard, type WalletCard, type WalletState } from "./walletCard";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "./walletSync";

export type TakeBackOptions = {
  lifafaId: bigint;
  sender: string;
  /** Called after the money came back, or when a try failed (the page re-reads the lifafa). */
  onChanged: () => Promise<void>;
  /** The money is back: show this panel. */
  onDone: (panel: HTMLElement) => void;
  /** The dashboard already has a wallet card: use that one instead of a second. */
  card?: WalletCard;
};

export function mountTakeBackCard(section: HTMLElement, { lifafaId, sender, onChanged, onDone, card: shared }: TakeBackOptions): () => void {
  section.innerHTML = `
    <h2>${shared ? `Take back lifafa #${lifafaId}` : "Are you the sender?"}</h2>
    <p class="muted small" data-f="intro"${shared ? " hidden" : ""}>Connect the wallet you sent this lifafa from to take back the unclaimed money.</p>
    <div data-f="wallet"></div>
    <p class="claimer-status" data-f="line" hidden></p>
    <div data-f="action"></div>
    <p class="error small" data-f="err" hidden></p>
  `;
  const f = (name: string) => section.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  const line = f("line");
  const action = f("action");
  const err = f("err");
  let run = 0; // drops results from older checks if the wallet changes mid-check
  let finished = false;

  const show = (text: string, tone: "muted" | "ready" | "blocked"): void => {
    if (tone === "muted") line.innerHTML = lineOutline(text); // our own words
    else line.textContent = text;
    line.className = `claimer-status claimer-${tone}`;
    line.hidden = false;
  };

  const check = async (state: WalletState): Promise<void> => {
    const mine = ++run;
    action.innerHTML = "";
    if (finished) return;
    if (!state.wallet) {
      line.hidden = true;
      return;
    }
    show("Checking this wallet…", "muted");
    if (shared && state.usdcFailed) return show("Could not read your wallet. Check your internet, then tap Refresh.", "blocked");
    action.innerHTML = actionOutline();
    if (!state.usdc) return; // the wallet card is still reading (or shows why it couldn't)

    const before = checkTakeBack(state.networkOk, state.usdc, state.wallet.address, sender);
    let status: TakeBackStatus;
    if (before === "dryRun") {
      try {
        status = takeBackFromDryRun({ amount: await simulateRefund(lifafaId, sender) });
      } catch (error) {
        console.error(error);
        status = takeBackFromDryRun({ error });
      }
    } else {
      status = before;
    }
    if (mine !== run) return;
    action.innerHTML = "";
    show(
      takeBackMessage(status, status.kind === "ready" ? formatUsdc(status.amount) : ""),
      status.kind === "ready" ? "ready" : "blocked",
    );
    if (status.kind === "ready") showButton(status.amount);
  };

  const onChange = (state: WalletState) => {
    err.hidden = true;
    void check(state);
  };
  const card = shared ?? mountWalletCard(f("wallet"), { onChange });
  const stop = shared?.listen(onChange);
  if (shared) onChange(shared.state);

  function showButton(amount: bigint): void {
    const label = `Take back ${formatUsdc(amount)} USDC`;
    action.innerHTML = `
      <button type="button" class="btn btn-wide btn-claim" data-f="go"></button>
      <p class="muted small">The money goes back to the wallet that sent it. You pay a tiny network fee in test XLM.</p>
    `;
    const button = action.querySelector<HTMLButtonElement>('[data-f="go"]')!;
    const fail = (text: string): void => {
      setSigning(false);
      button.disabled = false;
      setBusy(button, false);
      button.textContent = label;
      err.textContent = text;
      err.hidden = false;
    };
    button.textContent = label;
    const succeeded = async (result: RefundResult): Promise<void> => {
      finished = true;
      setSigning(false);
      run++;
      action.innerHTML = "";
      line.hidden = true;
      f("intro").hidden = true;
      showDone(result);
      await onChanged(); // the page now says "taken back"
      await card.refresh(); // new USDC balance
    };
    button.addEventListener("click", async () => {
      button.disabled = true;
      setSigning(true);
      setBusy(button, true);
      button.textContent = "Checking your wallet…";
      err.hidden = true;
      let signed = false;
      try {
        if (!(await card.confirmAccount())) return fail(WALLET_CHANGED_MESSAGE);
        button.textContent = "Waiting for your wallet…";
        const result = await refundLifafa(lifafaId, sender, card.signer(), () => {
          signed = true;
          button.textContent = "Sending to testnet…";
        });
        await succeeded(result);
      } catch (e) {
        console.error(e);
        if (finished) return; // the money is back; only a re-read failed
        if (e instanceof TxNotConfirmedError) {
          setSigning(false); // the wallet has done its part
          showPending(action, e, {
            onConfirmed: (r) => void succeeded({ amount: r.value ?? amount, txHash: r.hash, feeStroops: r.feeStroops }),
            onDidNotHappen: (why) => {
              setSigning(false);
              showButton(amount);
              err.textContent = `${why} Your money is still in the lifafa, so you can safely try again.`;
              err.hidden = false;
            },
          });
          return;
        }
        if (e instanceof WalletAccountChangedError) await card.confirmAccount(); // show the new account
        fail(takeBackFailureMessage(e, signed));
        void onChanged();
      }
    });
  }

  function showDone(result: { amount: bigint; txHash: string; feeStroops?: bigint }): void {
    const note = { paidBy: "you", feeStroops: result.feeStroops } as const;
    reportFee(note);
    onDone(
      successPanel({
        kind: "takeback",
        title: `${formatUsdc(result.amount)} USDC is back`,
        lines: ["It's in the wallet that sent this lifafa.", feeLine(note)],
        txHash: result.txHash,
      }),
    );
  }

  return () => {
    run++;
    stop?.();
  };
}
