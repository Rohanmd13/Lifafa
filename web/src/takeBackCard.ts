// "Are you the sender?" box, shown on a closed lifafa that still has unclaimed money.
// Connect a wallet; only the sender's wallet gets the "Take back N USDC" button.
// The sender signs the contract's refund() and pays the small network fee (the SOW sponsors only
// wallet creation and claims). The contract can only pay the original sender.
import { config } from "./config";
import { feeLine, reportFee } from "./feeSponsor";
import { formatUsdc } from "./format";
import { refundLifafa, simulateRefund, type RefundResult } from "./lifafa";
import { setBusy, skeleton } from "./loading";
import { showPending } from "./pendingTx";
import { celebration } from "./scenes";
import { TxNotConfirmedError } from "./sendTx";
import {
  checkTakeBack,
  takeBackFailureMessage,
  takeBackFromDryRun,
  takeBackMessage,
  type TakeBackStatus,
} from "./takeBackCheck";
import { mountWalletCard, type WalletState } from "./walletCard";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "./walletSync";

export type TakeBackOptions = {
  lifafaId: bigint;
  sender: string;
  /** Called after the money came back, or when a try failed (the page re-reads the lifafa). */
  onChanged: () => Promise<void>;
};

export function mountTakeBackCard(section: HTMLElement, { lifafaId, sender, onChanged }: TakeBackOptions): void {
  section.innerHTML = `
    <h2>Are you the sender?</h2>
    <p class="muted small" data-f="intro">Connect the wallet you sent this lifafa from to take back the unclaimed money.</p>
    <div data-f="wallet"></div>
    <p class="claimer-status" data-f="line" hidden></p>
    <div data-f="action"></div>
    <p class="error small" data-f="err" hidden></p>
    <p class="done done-big" data-f="done" hidden></p>
  `;
  const f = (name: string) => section.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  const line = f("line");
  const action = f("action");
  const err = f("err");
  let run = 0; // drops results from older checks if the wallet changes mid-check
  let finished = false;

  const show = (text: string, tone: "muted" | "ready" | "blocked"): void => {
    if (tone === "muted") line.replaceChildren(skeleton(text, 1));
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
    show(
      takeBackMessage(status, status.kind === "ready" ? formatUsdc(status.amount) : ""),
      status.kind === "ready" ? "ready" : "blocked",
    );
    if (status.kind === "ready") showButton(status.amount);
  };

  const card = mountWalletCard(f("wallet"), {
    onChange: (state) => {
      err.hidden = true;
      void check(state);
    },
  });

  function showButton(amount: bigint): void {
    const label = `Take back ${formatUsdc(amount)} USDC`;
    action.innerHTML = `
      <button type="button" class="btn btn-wide btn-claim" data-f="go"></button>
      <p class="muted small">The money goes back to the wallet that sent it. You pay a tiny network fee in test XLM.</p>
    `;
    const button = action.querySelector<HTMLButtonElement>('[data-f="go"]')!;
    const fail = (text: string): void => {
      button.disabled = false;
      setBusy(button, false);
      button.textContent = label;
      err.textContent = text;
      err.hidden = false;
    };
    button.textContent = label;
    const succeeded = async (result: RefundResult): Promise<void> => {
      finished = true;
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
          showPending(action, e, {
            onConfirmed: (r) => void succeeded({ amount: r.value ?? amount, txHash: r.hash, feeStroops: r.feeStroops }),
            onDidNotHappen: (why) => {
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
    const done = f("done");
    done.textContent = `✓ ${formatUsdc(result.amount)} USDC is back in your wallet. `;
    if (result.txHash) {
      const a = document.createElement("a");
      a.href = `${config.explorerUrl}/tx/${encodeURIComponent(result.txHash)}`;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "View transaction";
      done.append(a);
    }
    const note = { paidBy: "you", feeStroops: result.feeStroops } as const;
    reportFee(note);
    const fee = document.createElement("span");
    fee.className = "fee-line";
    fee.textContent = feeLine(note);
    done.append(fee);
    done.insertAdjacentHTML("afterbegin", celebration("takeback"));
    done.hidden = false;
  }
}
