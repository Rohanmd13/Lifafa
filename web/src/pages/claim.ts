// Claim page, opened from a link like /l/<id>.
// Shows the lifafa (no wallet needed). While it is open: connect a wallet and check if it can claim.
// New wallets get help: "Get test XLM" (testnet Friendbot) and "Add USDC to my wallet" (trustline).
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
  errorText,
  getLifafa,
  isUserRejection,
  simulateClaim,
  type Lifafa,
} from "../lifafa";
import { addUsdcTrustline, fundWithFriendbot } from "../onboarding";
import { mountTakeBackCard } from "../takeBackCard";
import type { ConnectedWallet } from "../wallet";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "../walletSync";
import { mountWalletCard, type WalletCard, type WalletState } from "../walletCard";

const REFRESH_MS = 20_000; // re-read shares left while the lifafa is open

export function renderClaim(root: HTMLElement, lifafaId: bigint): void {
  root.innerHTML = `
    <section class="card envelope" id="lifafa-card">
      <p class="muted">Reading lifafa #<span data-f="id"></span> from testnet…</p>
    </section>

    <section class="card" id="claim-section" hidden>
      <h2>Claim your share</h2>
      <h3 class="option-title">Claim with fingerprint</h3>
      <div id="passkey-body"></div>
      <h3 class="option-title">I already have a wallet</h3>
      <div id="wallet-body"></div>
      <p class="warning small" id="claimer-notice" hidden></p>
      <p class="done small" id="claimer-done" hidden></p>
      <p class="claimer-status" id="claimer-status" hidden></p>
      <div id="claimer-action"></div>
    </section>

    <section class="card" id="takeback-section" hidden></section>
  `;
  root.querySelector<HTMLElement>('[data-f="id"]')!.textContent = lifafaId.toString();
  mountDebugLine(root); // only with ?debug=1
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
      mountTakeBackCard(takeBackSection, { lifafaId, sender: lifafa.sender, onChanged: () => reloadLifafa() });
    }
    // After a claim the section stays visible (with the 🎉 line), even if that was the last share.
    claimSection.hidden = !open && !claimedBy;
    if (open) startClaimer(claimSection, lifafaId, lifafa.sender, lifafa.amount_per_share);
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

let reloadLifafa: () => Promise<void> = async () => undefined;
let claimedBy: string | undefined; // the address that claimed on this page

/** Draw the lifafa card. Returns what it shows (open, expired, …). */
function draw(card: HTMLElement, lifafaId: bigint, l: Lifafa): ClaimView {
  const view = claimView(l, chainNow());
  if (view.kind !== "open") {
    window.clearInterval(ticker);
    window.clearInterval(refresher);
  }

  card.innerHTML = `
    <p class="muted small">Lifafa #<span data-f="id"></span> · from <span data-f="sender"></span></p>
    <p class="big-amount"><span data-f="amount"></span> USDC <span class="muted">each</span></p>
    <p class="status" data-f="status"></p>
    <p class="muted small" data-f="detail"></p>
    <div data-f="action"></div>
  `;
  const f = (name: string) => card.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  f("id").textContent = lifafaId.toString();
  f("sender").textContent = shortAddress(l.sender);
  f("sender").title = l.sender;
  f("amount").textContent = formatUsdc(l.amount_per_share);

  const { status, detail } = describe(view, l);
  f("status").textContent = status;
  f("detail").textContent = detail;
  f("status").classList.toggle("status-open", view.kind === "open");

  if (view.kind !== "open") {
    f("action").innerHTML = `<p class="small"><a href="/">Send your own lifafa</a></p>`;
  }
  return view;
}

// ---------- claimer: connect + checks ----------

let walletCard: WalletCard | undefined;
let checkRun = 0; // drops results from older checks if the wallet changes mid-check

function startClaimer(section: HTMLElement, lifafaId: bigint, sender: string, amount: bigint): void {
  if (walletCard) return; // mount once
  const ui: ClaimerUi = {
    line: section.querySelector<HTMLElement>("#claimer-status")!,
    action: section.querySelector<HTMLElement>("#claimer-action")!,
    done: section.querySelector<HTMLElement>("#claimer-done")!,
    notice: section.querySelector<HTMLElement>("#claimer-notice")!,
  };
  // Passkey option, loaded separately so the wallet option below never depends on it.
  const passkeyBody = section.querySelector<HTMLElement>("#passkey-body")!;
  void import("../passkeyCard")
    .then((m) =>
      m.mountPasskeyCard(passkeyBody, {
        lifafaId,
        onClaimed: (wallet) => {
          claimedBy = wallet; // keeps this section visible even if that was the last share
          void reloadLifafa(); // shares-left number updates
        },
      }),
    )
    .catch((err) => {
      console.error(err);
      passkeyBody.innerHTML = `<p class="muted small">Fingerprint wallets couldn't load. Reload the page, or use a wallet below.</p>`;
    });
  walletCard = mountWalletCard(section.querySelector<HTMLElement>("#wallet-body")!, {
    showUsdcHelp: false, // the claimer status below explains each case
    onChange: (state) => void runChecks(state, ui, lifafaId, sender, amount),
  });
}

type ClaimerUi = { line: HTMLElement; action: HTMLElement; done: HTMLElement; notice: HTMLElement };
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
    line.hidden = true; // the 🎉 line above already says what happened
    return;
  }
  if (!state.usdc) {
    show(line, "Checking this wallet…", "muted");
    return;
  }

  const before = checkBeforeDryRun(state.networkOk, state.usdc, wallet.address, sender);
  let status: ClaimerStatus;
  if (before === "dryRun") {
    show(line, "Checking this wallet…", "muted");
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
  show(line, claimerMessage(status, formatUsdc(amount)), status.kind === "ready" ? "ready" : "blocked");
  if (status.kind === "noAccount") showFriendbotButton(ui, wallet);
  if (status.kind === "noTrustline") showTrustlineButton(ui, wallet);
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
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Checking your wallet…";
    err.hidden = true;
    if (!(await readyToSign(ui)) || !walletCard) {
      button.disabled = false;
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
          button.textContent = "Sending to testnet…";
        },
        undefined, // the page's sponsor (feeSponsor.ts)
        (why) => {
          // Never ask for a second signature without saying why.
          ui.notice.textContent = secondSignatureMessage(why);
          ui.notice.hidden = false;
          button.textContent = "Approve once more in your wallet…";
        },
      );
      ui.notice.hidden = true;
      claimedBy = wallet.address;
      ui.action.innerHTML = "";
      ui.line.hidden = true;
      markDone(ui, wallet, `🎉 You got ${formatUsdc(result.amount)} USDC!`, result.txHash);
      ui.done.classList.add("done-big");
      // Who paid the network fee (sponsor, or the user when the sponsor wasn't available).
      const note = { paidBy: result.paidBy, feeStroops: result.feeStroops, why: result.why } as const;
      reportFee(note);
      const fee = document.createElement("span");
      fee.className = "fee-line";
      fee.textContent = feeLine(note);
      ui.done.append(fee);
      await reloadLifafa(); // updated "X of N left"
      await walletCard?.refresh(); // updated USDC balance
    } catch (e) {
      console.error(e);
      button.disabled = false;
      button.textContent = label;
      err.textContent = claimFailureMessage(e);
      err.hidden = false;
      if (e instanceof WalletAccountChangedError) await followWallet(ui);
      void reloadLifafa(); // if it closed or ran out, the card shows that now
    }
  });
}

// ---------- help for new wallets ----------

function showFriendbotButton(ui: ClaimerUi, wallet: ConnectedWallet): void {
  ui.action.innerHTML = `
    <button type="button" class="btn btn-wide" data-f="go">Get test XLM (testnet only, free)</button>
    <p class="muted small">Asks Stellar's testnet Friendbot for free play-money XLM. It has no real value
      and only works on Testnet.</p>
    <p class="error small" data-f="err" hidden></p>
  `;
  const button = ui.action.querySelector<HTMLButtonElement>('[data-f="go"]')!;
  const err = ui.action.querySelector<HTMLElement>('[data-f="err"]')!;
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Getting test XLM…";
    err.hidden = true;
    try {
      const outcome = await fundWithFriendbot(wallet.address);
      if (!outcome.ok) throw new Error(outcome.reason);
      markDone(ui, wallet, "✓ Test XLM received (free testnet play money).");
      await walletCard?.refresh(); // re-reads the account, which re-runs the checks
    } catch (e) {
      console.error(e);
      button.disabled = false;
      button.textContent = "Get test XLM (testnet only, free)";
      err.textContent = `Could not get test XLM. Wait a minute and try again. (${errorText(e).slice(0, 160)})`;
      err.hidden = false;
    }
  });
}

function showTrustlineButton(ui: ClaimerUi, wallet: ConnectedWallet): void {
  const label = "Add USDC to my wallet";
  ui.action.innerHTML = `
    <button type="button" class="btn btn-wide" data-f="go">${label}</button>
    <p class="muted small">A one-time setup so your wallet can hold USDC. Your wallet will ask you to approve it.
      It costs a tiny amount of test XLM.</p>
    <p class="error small" data-f="err" hidden></p>
  `;
  const button = ui.action.querySelector<HTMLButtonElement>('[data-f="go"]')!;
  const err = ui.action.querySelector<HTMLElement>('[data-f="err"]')!;
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Checking your wallet…";
    err.hidden = true;
    if (!(await readyToSign(ui)) || !walletCard) {
      button.disabled = false;
      button.textContent = label;
      return;
    }
    button.textContent = "Waiting for your wallet…";
    try {
      const hash = await addUsdcTrustline(wallet.address, walletCard.signer(), () => {
        button.textContent = "Adding USDC…";
      });
      markDone(ui, wallet, "✓ USDC added to your wallet.", hash);
      await walletCard?.refresh(); // re-reads the account, which re-runs the checks
    } catch (e) {
      console.error(e);
      button.disabled = false;
      button.textContent = label;
      err.textContent =
        e instanceof WalletAccountChangedError
          ? WALLET_CHANGED_MESSAGE
          : isUserRejection(e)
            ? "You cancelled in your wallet. Nothing was sent."
            : `Could not add USDC. Nothing was changed. (${errorText(e).slice(0, 160)})`;
      err.hidden = false;
      if (e instanceof WalletAccountChangedError) await followWallet(ui);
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
  line.textContent = text;
  line.className = `claimer-status claimer-${tone}`;
  line.hidden = false;
}

function describe(view: ClaimView, l: Lifafa): { status: string; detail: string } {
  const closes = `Closes ${formatTime(l.expires_at)}.`;
  switch (view.kind) {
    case "open":
      return {
        status: `${view.sharesLeft} of ${l.share_count} left · open for ${formatTimeLeft(view.secondsLeft)} more`,
        detail: `${closes} The first ${l.share_count} people to claim each get one equal share.`,
      };
    case "allClaimed":
      return { status: "All shares have been claimed.", detail: `All ${l.share_count} shares are gone.` };
    case "expired":
      return {
        status: "This lifafa has closed.",
        detail: `Time ran out at ${formatTime(l.expires_at)}. ${view.sharesLeft} of ${l.share_count} shares were not claimed; the sender can take them back.`,
      };
    case "takenBack":
      return { status: "This lifafa has closed.", detail: "The sender has taken back the unclaimed money." };
  }
}

function showProblem(card: HTMLElement, message: string): void {
  card.innerHTML = `
    <p class="error" data-f="msg"></p>
    <p class="small"><a href="/">Go to Lifafa</a></p>
  `;
  card.querySelector<HTMLElement>('[data-f="msg"]')!.textContent = message;
}
