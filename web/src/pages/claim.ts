// Claim page, opened from a link like /l/<id>.
// Shows the lifafa (no wallet needed). While it is open: connect a wallet and check if it can claim.
// New wallets get help: "Get test XLM" and "Add USDC to my wallet" (setupButtons.ts).
// The cover and greeting come from the link and are already drawn (claimShell.ts).
// When every check passes: a "Claim" button signs in the wallet and sends through Stellar RPC.
// After it closes with money left: the sender's "Take back" box (takeBackCard.ts).
// Above it: the "Claim with fingerprint" (passkey wallet) option, from passkeyCard.ts.
import { chainNow, syncChainTime } from "../chainTime";
import {
  checkBeforeDryRun,
  claimerMessage,
  claimFailureMessage,
  statusFromDryRun,
  type ClaimerStatus,
} from "../claimerCheck";
import { claimView, formatTimeLeft, type ClaimView } from "../claimView";
import { config } from "../config";
import { mountDebugLine } from "../debugLine";
import { formatTime, formatUsdc, shortAddress } from "../format";
import { feeLine, reportFee, secondSignatureMessage } from "../feeSponsor";
import {
  claimLifafa,
  contractErrorName,
  getLifafa,
  simulateClaim,
  type ClaimResult,
  type Lifafa,
} from "../lifafa";
import { rememberWalletKind } from "../knownWallet";
import { shareBar } from "../shareBar";
import { successPanel } from "../success";
import { setBusy } from "../loading";
import { actionOutline, lineOutline } from "../outlines";
import { showPending } from "../pendingTx";
import { TxNotConfirmedError } from "../sendTx";
import { showFriendbotButton, showTrustlineButton, type SetupContext } from "../setupButtons";
import { mountTakeBackCard } from "../takeBackCard";
import type { ConnectedWallet } from "../wallet";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "../walletSync";
import { mountWalletCard, type WalletCard, type WalletState } from "../walletCard";

const REFRESH_MS = 20_000; // re-read shares left while the lifafa is open

/** Fills in the page that claimShell.ts has already drawn. */
export function renderClaim(root: HTMLElement, lifafaId: bigint): void {
  mountDebugLine(root.querySelector<HTMLElement>(".claim-side")!); // only with ?debug=1
  void load(root, lifafaId);
}

let ticker: number | undefined;
let refresher: number | undefined;

async function load(root: HTMLElement, lifafaId: bigint): Promise<void> {
  const card = root.querySelector<HTMLElement>("#lifafa-card")!;
  const claimSection = root.querySelector<HTMLElement>("#claim-section")!;
  let lifafa: Lifafa;
  try {
    await syncChainTime().catch(() => undefined); // fall back to this device's clock
    lifafa = await getLifafa(lifafaId);
  } catch (err) {
    console.error(err);
    showProblem(card, contractErrorName(err) === "NotFound"
      ? "This lifafa link does not exist. Check that you have the whole link, or ask the sender to share it again."
      : "Could not read this lifafa from testnet. Check your internet and reload the page.");
    return;
  }

  const takeBackSection = root.querySelector<HTMLElement>("#takeback-section")!;
  let takeBackMounted = false;
  const onDraw = (view: ClaimView) => {
    const open = view.kind === "open";
    // Closed with money left: the sender can take it back. Stays visible afterwards (with the ✓ line).
    if (view.kind === "expired" && !takeBackMounted) {
      takeBackMounted = true;
      takeBackSection.hidden = false;
      mountTakeBackCard(takeBackSection, { lifafaId, sender: lifafa.sender, onChanged: () => reloadLifafa(), onDone: (panel) => showSuccess(root, panel) });
    }
    claimSection.hidden = !open;
    if (open) startClaimer(root, claimSection, lifafaId, lifafa.sender, lifafa.amount_per_share);
  };
  onDraw(draw(card, lifafaId, lifafa));

  // Re-read from testnet and redraw now (used every 20 s, and right after a claim).
  reloadLifafa = async () => {
    try {
      lifafa = await getLifafa(lifafaId);
      onDraw(draw(card, lifafaId, lifafa));
    } catch (err) {
      console.error(err); // keep showing the last good data
    }
  };

  // Keep the countdown and the shares-left number fresh while it is open.
  window.clearInterval(ticker);
  window.clearInterval(refresher);
  ticker = window.setInterval(() => onDraw(draw(card, lifafaId, lifafa)), 1000);
  refresher = window.setInterval(() => void reloadLifafa(), REFRESH_MS);
}

/** Claimed, or taken back: the success panel takes the place of everything else in the panel. */
function showSuccess(root: HTMLElement, panel: HTMLElement): void {
  root.querySelector<HTMLElement>("#claim-panel")!.hidden = true;
  const box = root.querySelector<HTMLElement>("#success")!;
  box.replaceChildren(panel);
  box.hidden = false;
  root.querySelector<HTMLElement>(".claim-grid")!.dataset.won = "";
  scrollTo({ top: 0, behavior: "instant" });
  panel.querySelector<HTMLElement>(".won-title")?.focus({ preventScroll: true }); // screen readers read it out
}

/** A wallet is connected: offer its dashboard. The claim itself stays on this page. */
function showMyLifafas(root: HTMLElement): void {
  root.querySelector<HTMLElement>(".my-lifafas")!.hidden = false;
}

let reloadLifafa: () => Promise<void> = async () => undefined;
let claimedBy: string | undefined; // the address that claimed on this page

/** Draw the lifafa card. Returns what it shows (open, expired, …). */
function draw(card: HTMLElement, lifafaId: bigint, l: Lifafa): ClaimView {
  const view = claimView(l, chainNow());
  if (view.kind !== "open") {
    window.clearInterval(ticker);
    window.clearInterval(refresher);
  }

  // Build the card once per state; the one-second tick only updates the two lines of text.
  if (card.dataset.state !== view.kind) {
    card.dataset.state = view.kind;
    card.innerHTML = `
      <p class="amount-row"><span class="big-amount"><span data-f="amount"></span> USDC</span><span data-f="closes"></span></p>
      <div data-f="bar"></div>
      <p class="status" data-f="status"></p>
      <p class="muted small" data-f="detail"></p>
      <p class="muted small">Lifafa #<span data-f="id"></span> from <span data-f="sender"></span></p>
      <div data-f="action"></div>
    `;
    const put = (name: string) => card.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
    put("id").textContent = lifafaId.toString();
    put("sender").textContent = shortAddress(l.sender);
    put("sender").title = l.sender;
    put("amount").textContent = formatUsdc(l.amount_per_share);
    put("status").classList.toggle("status-open", view.kind === "open");
    if (view.kind !== "open") put("action").innerHTML = `<a class="btn btn-secondary" href="/dashboard#send">Send your own lifafa</a>`;
  }
  const { status, closes, detail } = describe(view, l);
  const set = (name: string, text: string) => {
    const line = card.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
    if (line.textContent !== text) line.textContent = text;
  };
  const bar = card.querySelector<HTMLElement>('[data-f="bar"]')!;
  const claimed = String(l.claimed_count);
  if (bar.dataset.claimed !== claimed) {
    bar.dataset.claimed = claimed;
    bar.innerHTML = shareBar(l.claimed_count, l.share_count);
  }
  set("closes", closes);
  set("status", status);
  set("detail", detail);
  return view;
}

// ---------- claimer: connect + checks ----------

let walletCard: WalletCard | undefined;
let checkRun = 0; // drops results from older checks if the wallet changes mid-check

function startClaimer(root: HTMLElement, section: HTMLElement, lifafaId: bigint, sender: string, amount: bigint): void {
  if (walletCard) return; // mount once
  const ui: ClaimerUi = {
    line: section.querySelector<HTMLElement>("#claimer-status")!,
    action: section.querySelector<HTMLElement>("#claimer-action")!,
    done: section.querySelector<HTMLElement>("#claimer-done")!,
    notice: section.querySelector<HTMLElement>("#claimer-notice")!,
    won: (panel) => showSuccess(root, panel),
  };
  const walletOption = section.querySelector<HTMLElement>("#wallet-option")!;
  const useWalletApp = () => void (walletOption.hidden = false);
  // Passkey option, loaded separately so the wallet option below never depends on it.
  const passkeyBody = section.querySelector<HTMLElement>("#passkey-body")!;
  void import("../passkeyCard")
    .then((m) =>
      m.mountPasskeyCard(passkeyBody, {
        lifafaId,
        useWalletApp,
        onWallet: () => showMyLifafas(root),
        onClaimed: (wallet, panel) => {
          claimedBy = wallet;
          showSuccess(root, panel);
          void reloadLifafa(); // shares-left number updates
        },
      }),
    )
    .catch((err) => {
      console.error(err);
      useWalletApp();
      passkeyBody.innerHTML = `<p class="muted small">Fingerprint wallets couldn't load. Reload the page, or use a wallet below.</p>`;
    });
  walletCard = mountWalletCard(section.querySelector<HTMLElement>("#wallet-body")!, {
    onChange: (state) => {
      if (state.wallet) {
        useWalletApp(); // connected before, or from the header
        showMyLifafas(root);
      }
      void runChecks(state, ui, lifafaId, sender, amount);
    },
  });
}

type ClaimerUi = { line: HTMLElement; action: HTMLElement; done: HTMLElement; notice: HTMLElement; won: (panel: HTMLElement) => void };
let doneFor: string | undefined; // the address the ✓ line belongs to

async function runChecks(
  state: WalletState,
  ui: ClaimerUi,
  lifafaId: bigint,
  sender: string,
  amount: bigint,
): Promise<void> {
  const run = ++checkRun;
  const { line } = ui;
  const wallet = state.wallet;
  ui.action.innerHTML = "";
  if (wallet?.address !== doneFor) ui.done.hidden = true; // a ✓ from another wallet no longer applies
  if (!wallet) {
    line.hidden = true;
    return;
  }
  if (wallet.address === claimedBy) {
    line.hidden = true; // the success panel already says what happened
    return;
  }
  if (!state.usdc) {
    show(line, "Checking this wallet…", "muted");
    if (!state.usdcFailed) ui.action.innerHTML = actionOutline();
    return;
  }

  const before = checkBeforeDryRun(state.networkOk, state.usdc, wallet.address, sender);
  let status: ClaimerStatus;
  if (before === "dryRun") {
    show(line, "Checking this wallet…", "muted");
    ui.action.innerHTML = actionOutline();
    try {
      status = statusFromDryRun({ amount: await simulateClaim(lifafaId, wallet.address) });
    } catch (error) {
      console.error(error);
      status = statusFromDryRun({ error });
    }
  } else {
    status = before;
  }
  if (run !== checkRun) return; // a newer check started; ignore this one
  ui.action.innerHTML = "";
  show(line, claimerMessage(status, formatUsdc(amount)), status.kind === "ready" ? "ready" : "blocked");
  if (walletCard) {
    const setup: SetupContext = {
      action: ui.action,
      wallet,
      card: walletCard,
      readyToSign: () => readyToSign(ui),
      followWallet: () => followWallet(ui),
      markDone: (text, txHash) => markDone(ui, wallet, text, txHash),
    };
    if (status.kind === "noAccount") showFriendbotButton(setup);
    if (status.kind === "noTrustline") showTrustlineButton(setup);
  }
  if (status.kind === "ready") showClaimButton(ui, wallet, lifafaId, status.amount);
}

/**
 * Right before a signature: is the wallet still on the account shown? If not, the wallet card
 * switches to the new account (which re-runs the checks and redraws the buttons) and we explain
 * why nothing was signed. Returns true when it is safe to ask for the signature.
 */
async function readyToSign(ui: ClaimerUi): Promise<boolean> {
  ui.notice.hidden = true;
  if (walletCard && (await walletCard.confirmAccount())) return true;
  ui.notice.textContent = WALLET_CHANGED_MESSAGE;
  ui.notice.hidden = false;
  return false;
}

/** After a WalletAccountChangedError: show the account the wallet is really on now. */
async function followWallet(ui: ClaimerUi): Promise<void> {
  ui.notice.textContent = WALLET_CHANGED_MESSAGE;
  ui.notice.hidden = false;
  await walletCard?.confirmAccount();
}

// ---------- claim ----------

function showClaimButton(ui: ClaimerUi, wallet: ConnectedWallet, lifafaId: bigint, amount: bigint): void {
  const label = `Claim ${formatUsdc(amount)} USDC`;
  ui.action.innerHTML = `
    <button type="button" class="btn btn-wide btn-claim" data-f="go"></button>
    <p class="error small" data-f="err" hidden></p>
  `;
  const button = ui.action.querySelector<HTMLButtonElement>('[data-f="go"]')!;
  const err = ui.action.querySelector<HTMLElement>('[data-f="err"]')!;
  button.textContent = label;

  const succeeded = async (result: ClaimResult): Promise<void> => {
    ui.notice.hidden = true;
    claimedBy = wallet.address;
    rememberWalletKind("app"); // used last: the dashboard opens with it
    ui.action.innerHTML = "";
    ui.line.hidden = true;
    // Who paid the network fee (sponsor, or the user when the sponsor wasn't available).
    const note = { paidBy: result.paidBy, feeStroops: result.feeStroops, why: result.why } as const;
    reportFee(note);
    ui.won(successPanel({ kind: "claim", title: `You got ${formatUsdc(result.amount)} USDC`, lines: [`It's in your ${wallet.walletName} wallet.`, feeLine(note)], txHash: result.txHash }));
    await reloadLifafa(); // updated "X of N left"
    await walletCard?.refresh(); // updated USDC balance
  };

  button.addEventListener("click", async () => {
    let signed = false;
    button.disabled = true;
    setBusy(button, true);
    button.textContent = "Checking your wallet…";
    err.hidden = true;
    if (!(await readyToSign(ui)) || !walletCard) {
      button.disabled = false;
      setBusy(button, false);
      button.textContent = label;
      return;
    }
    button.textContent = "Waiting for your wallet…";
    try {
      const result = await claimLifafa(
        lifafaId,
        wallet.address,
        walletCard.signer(),
        () => {
          signed = true;
          button.textContent = "Sending your share…";
        },
        undefined, // the page's sponsor (feeSponsor.ts)
        (why) => {
          // Never ask for a second signature without saying why.
          ui.notice.textContent = secondSignatureMessage(why);
          ui.notice.hidden = false;
          button.textContent = "Approve once more in your wallet…";
        },
      );
      await succeeded(result);
    } catch (e) {
      console.error(e);
      if (claimedBy === wallet.address) return; // the share arrived; only a re-read failed
      if (e instanceof TxNotConfirmedError) {
        // Self-paid and sent, no answer yet: look the same transaction up instead of signing again.
        ui.notice.hidden = true;
        ui.line.hidden = true;
        showPending(ui.action, e, {
          onConfirmed: (r) => void succeeded({ amount: r.value ?? amount, txHash: r.hash, paidBy: "you", feeStroops: r.feeStroops }),
          onDidNotHappen: (why) => {
            showClaimButton(ui, wallet, lifafaId, amount);
            const line = ui.action.querySelector<HTMLElement>('[data-f="err"]')!;
            line.textContent = `${why} You can safely try again.`;
            line.hidden = false;
          },
        });
        return;
      }
      button.disabled = false;
      setBusy(button, false);
      button.textContent = label;
      err.textContent = claimFailureMessage(e, signed);
      err.hidden = false;
      if (e instanceof WalletAccountChangedError) await followWallet(ui);
      void reloadLifafa(); // if it closed or ran out, the card shows that now
    }
  });
}

/** A ✓ line that stays visible while the checks re-run. */
function markDone(ui: ClaimerUi, wallet: ConnectedWallet, text: string, txHash?: string): void {
  doneFor = wallet.address;
  ui.done.textContent = text + " ";
  if (txHash) {
    const a = document.createElement("a");
    a.href = `${config.explorerUrl}/tx/${encodeURIComponent(txHash)}`;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "View transaction";
    ui.done.append(a);
  }
  ui.done.hidden = false;
}

function show(line: HTMLElement, text: string, tone: "muted" | "ready" | "blocked"): void {
  if (tone === "muted") line.innerHTML = lineOutline(text); // our own words
  else line.textContent = text;
  line.className = `claimer-status claimer-${tone}`;
  line.hidden = false;
}

function describe(view: ClaimView, l: Lifafa): { status: string; closes: string; detail: string } {
  const closes = `Closes ${formatTime(l.expires_at)}.`;
  switch (view.kind) {
    case "open":
      return {
        status: `${view.sharesLeft} of ${l.share_count} shares left`,
        closes: `Closes in ${formatTimeLeft(view.secondsLeft)}`,
        detail: `${closes} The first ${l.share_count} people to claim each get one equal share.`,
      };
    case "allClaimed":
      return { status: "All shares have been claimed.", closes: "Finished", detail: `All ${l.share_count} shares are gone.` };
    case "expired":
      return {
        status: "This lifafa has closed.",
        closes: "Closed",
        detail: `Time ran out at ${formatTime(l.expires_at)}. ${view.sharesLeft} of ${l.share_count} shares were not claimed; the sender can take them back.`,
      };
    case "takenBack":
      return { status: "This lifafa has closed.", closes: "Closed", detail: "The sender has taken back the unclaimed money." };
  }
}

function showProblem(card: HTMLElement, message: string): void {
  document.body.dataset.problem = ""; // no cover for a lifafa that isn't there
  card.className = "problem";
  card.innerHTML = `
    <h1 class="problem-title">This lifafa won't open</h1>
    <p data-f="msg"></p>
    <p><a class="btn" href="/">Go to Lifafa</a></p>
  `;
  card.querySelector<HTMLElement>('[data-f="msg"]')!.textContent = message;
}
