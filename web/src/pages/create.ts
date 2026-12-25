// Create page: connect a wallet, pick a cover, fill the form, see the total, sign, get the share link.
// A wallet that isn't ready gets "Get test XLM" / "Add USDC to my wallet" (setupButtons.ts).
import { claimerMessage } from "../claimerCheck";
import { config } from "../config";
import { coverArt, coverById, COVERS, DEFAULT_COVER, type CoverId } from "../covers";
import { checkCreateInput, DEFAULT_EXPIRY_SECONDS, EXPIRY_OPTIONS, MAX_SHARES } from "../createInput";
import { formatUsdc } from "../format";
import { createLifafa, errorText } from "../lifafa";
import { shareLink } from "../router";
import { showFriendbotButton, showTrustlineButton, type SetupContext } from "../setupButtons";
import { mountWalletCard, usdcBalance, type WalletCard, type WalletState } from "../walletCard";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "../walletSync";

export function renderCreate(root: HTMLElement): void {
  root.innerHTML = `
    <h1>Lifafa</h1>
    <p>Send money to your whole group as one link. The first people to open it each get an equal share.</p>

    <section class="card">
      <h2>1. Your wallet</h2>
      <div id="wallet-body"></div>
      <p class="warning small" id="setup-notice" hidden></p>
      <p class="done small" id="setup-done" hidden></p>
      <p class="claimer-status claimer-blocked" id="setup-line" hidden></p>
      <div id="setup-action"></div>
    </section>

    <section class="card">
      <h2>2. Your lifafa</h2>
      <form id="create-form" novalidate>
        <fieldset class="cover-picker">
          <legend>Cover</legend>
          ${COVERS.map(
            (c) => `<label class="cover-option">
              <input type="radio" name="cover" value="${c.id}"${c.id === DEFAULT_COVER ? " checked" : ""} />
              <span class="cover-thumb">${coverArt(c.id)}</span>
              <span class="cover-name">${c.label}</span>
            </label>`,
          ).join("")}
        </fieldset>

        <label for="amount">Amount per person (USDC)</label>
        <input id="amount" name="amount" inputmode="decimal" autocomplete="off" placeholder="1" value="1" />

        <label for="shares">Number of people (1–${MAX_SHARES})</label>
        <input id="shares" name="shares" inputmode="numeric" autocomplete="off" placeholder="5" value="5" />

        <label for="expiry">Open for</label>
        <select id="expiry" name="expiry">
          ${EXPIRY_OPTIONS.map(
            (o) => `<option value="${o.seconds}"${o.seconds === DEFAULT_EXPIRY_SECONDS ? " selected" : ""}>${o.label}</option>`,
          ).join("")}
        </select>

        <p class="total" id="total"></p>
        <p class="error small" id="form-error" hidden></p>
        <button type="submit" class="btn btn-wide" id="create-btn" disabled>Connect a wallet first</button>
        <p class="muted small" id="create-status" hidden></p>
      </form>
    </section>

    <section class="card" id="result" hidden></section>
  `;

  const form = root.querySelector<HTMLFormElement>("#create-form")!;
  const resultCard = root.querySelector<HTMLElement>("#result")!;

  const card = mountWalletCard(root.querySelector<HTMLElement>("#wallet-body")!, {
    onChange: (state) => {
      updateForm(form, state);
      updateSetup(root, state);
    },
  });
  setupCard = card;
  const refreshForm = () => updateForm(form, card.state);
  form.addEventListener("input", refreshForm);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void submit(form, card, resultCard);
  });
  refreshForm();
}

// ---------- wallet not ready yet ----------

let setupCard: WalletCard | undefined;
let setupDoneFor: string | undefined; // the address the ✓ line belongs to

function updateSetup(root: HTMLElement, state: WalletState): void {
  const el = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  const [notice, done, line, action] = [el("setup-notice"), el("setup-done"), el("setup-line"), el("setup-action")];
  const { wallet, usdc } = state;
  action.innerHTML = "";
  line.hidden = true;
  if (wallet?.address !== setupDoneFor) done.hidden = true; // a ✓ from another wallet no longer applies
  const card = setupCard;
  if (!card || !wallet || !state.networkOk || !usdc || usdc.kind === "ok") return;

  line.textContent = claimerMessage(usdc, "");
  line.hidden = false;
  const walletChanged = () => {
    notice.textContent = WALLET_CHANGED_MESSAGE;
    notice.hidden = false;
  };
  const ctx: SetupContext = {
    action,
    wallet,
    card,
    readyToSign: async () => {
      notice.hidden = true;
      const same = await card.confirmAccount();
      if (!same) walletChanged();
      return same;
    },
    followWallet: async () => {
      walletChanged();
      await card.confirmAccount();
    },
    markDone: (text, txHash) => {
      setupDoneFor = wallet.address;
      done.textContent = `${text} `;
      if (txHash) {
        const a = document.createElement("a");
        a.href = `${config.explorerUrl}/tx/${encodeURIComponent(txHash)}`;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "View transaction";
        done.append(a);
      }
      done.hidden = false;
    },
  };
  if (usdc.kind === "noAccount") showFriendbotButton(ctx);
  else showTrustlineButton(ctx);
}

// ---------- form ----------

function readForm(form: HTMLFormElement) {
  const get = (id: string) => form.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!.value;
  const cover = coverById(form.querySelector<HTMLInputElement>('input[name="cover"]:checked')?.value).id;
  return { amount: get("amount"), shares: get("shares"), expiry: Number(get("expiry")), cover };
}

function updateForm(form: HTMLFormElement, state: WalletState): void {
  const total = form.querySelector<HTMLElement>("#total")!;
  const error = form.querySelector<HTMLElement>("#form-error")!;
  const button = form.querySelector<HTMLButtonElement>("#create-btn")!;
  if (button.dataset.busy === "1") return;

  const { amount, shares, expiry } = readForm(form);
  const checked = checkCreateInput(amount, shares, expiry, usdcBalance(state));

  if (checked.ok) {
    const v = checked.value;
    total.textContent = `Total to lock: ${formatUsdc(v.total)} USDC (${v.shareCount} × ${formatUsdc(v.amountPerShare)} USDC)`;
    error.hidden = true;
  } else {
    total.textContent = "";
    error.textContent = checked.error;
    error.hidden = false;
  }

  let label = "Create lifafa";
  let enabled = checked.ok;
  if (!state.wallet) [label, enabled] = ["Connect a wallet first", false];
  else if (!state.networkOk) [label, enabled] = ["Switch your wallet to Testnet", false];
  else if (usdcBalance(state) === undefined) [label, enabled] = ["Set up your wallet first (step 1)", false];
  else if (checked.ok) label = `Lock ${formatUsdc(checked.value.total)} USDC and create`;
  button.textContent = label;
  button.disabled = !enabled;
}

async function submit(form: HTMLFormElement, card: WalletCard, resultCard: HTMLElement): Promise<void> {
  const state = card.state;
  const wallet = state.wallet;
  const button = form.querySelector<HTMLButtonElement>("#create-btn")!;
  const status = form.querySelector<HTMLElement>("#create-status")!;
  const error = form.querySelector<HTMLElement>("#form-error")!;
  if (!wallet || button.dataset.busy === "1") return;

  const { amount, shares, expiry, cover } = readForm(form);
  const checked = checkCreateInput(amount, shares, expiry, usdcBalance(state));
  if (!checked.ok) return;

  const setBusy = (busy: boolean, text = "") => {
    button.dataset.busy = busy ? "1" : "";
    button.disabled = busy;
    form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((el) => (el.disabled = busy));
    status.textContent = text;
    status.hidden = !text;
  };

  error.hidden = true;
  button.textContent = "Checking your wallet…";
  setBusy(true);

  // Is the wallet still on the account (and network) shown? If not, the card updates; don't sign.
  if (!(await card.confirmAccount())) {
    setBusy(false);
    error.textContent = WALLET_CHANGED_MESSAGE;
    error.hidden = false;
    updateForm(form, state);
    return;
  }

  button.textContent = "Waiting for your wallet…";
  setBusy(true, "Check the amount in your wallet and approve it.");

  try {
    const result = await createLifafa(wallet.address, checked.value, card.signer(), () => {
      button.textContent = "Sending to testnet…";
      status.textContent = "Signed. Waiting for the network to confirm (a few seconds).";
    });
    setBusy(false);
    showResult(resultCard, result.lifafaId, result.txHash, checked.value.total, cover);
    void card.refresh(); // new USDC balance
  } catch (err) {
    console.error(err);
    setBusy(false);
    error.textContent = friendlyCreateError(err);
    error.hidden = false;
    if (err instanceof WalletAccountChangedError) await card.confirmAccount(); // show the new account
  }
  updateForm(form, state);
}

function friendlyCreateError(err: unknown): string {
  if (err instanceof WalletAccountChangedError) return WALLET_CHANGED_MESSAGE;
  const text = errorText(err);
  if (/reject|denied|declin|cancel/i.test(text)) return "You cancelled in your wallet. Nothing was sent.";
  if (/network|passphrase/i.test(text) && /mismatch|wrong|different/i.test(text)) {
    return "Your wallet is on a different network. Switch it to Testnet and try again.";
  }
  return `Could not create the lifafa. Nothing was locked. (${text.slice(0, 160)})`;
}

function showResult(card: HTMLElement, lifafaId: bigint, txHash: string, total: bigint, cover: CoverId): void {
  const link = shareLink(lifafaId, undefined, cover);
  card.innerHTML = `
    <div class="cover">${coverArt(cover)}</div>
    <h2>Lifafa #<span data-f="id"></span> is ready</h2>
    <p><span data-f="total"></span> USDC is locked. Share this link with your group:</p>
    <div class="share-row">
      <input data-f="link" readonly aria-label="Share link" />
      <button type="button" class="btn btn-copy" data-f="copy">Copy</button>
    </div>
    <p class="small"><a data-f="open" target="_blank" rel="noopener">Open the link</a></p>
    <p class="small"><a data-f="tx" target="_blank" rel="noopener">View transaction on stellar.expert</a></p>
  `;
  const f = <T extends HTMLElement>(name: string) => card.querySelector<T>(`[data-f="${name}"]`)!;
  f("id").textContent = lifafaId.toString();
  f("total").textContent = formatUsdc(total);
  const input = f<HTMLInputElement>("link");
  input.value = link;
  f<HTMLAnchorElement>("open").href = link;
  const tx = f<HTMLAnchorElement>("tx");
  if (txHash) tx.href = `${config.explorerUrl}/tx/${encodeURIComponent(txHash)}`;
  else tx.hidden = true;

  const copy = f<HTMLButtonElement>("copy");
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      input.select(); // fallback: select it so the user can copy by hand
      document.execCommand?.("copy");
    }
    copy.textContent = "Copied!";
    setTimeout(() => (copy.textContent = "Copy"), 2000);
  });

  card.hidden = false;
  card.scrollIntoView({ behavior: "smooth", block: "start" });
}
