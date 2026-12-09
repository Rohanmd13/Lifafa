// Create page: connect a wallet, fill the form, see the total, sign, get the share link.
import { config } from "../config";
import { checkCreateInput, DEFAULT_EXPIRY_SECONDS, EXPIRY_OPTIONS, MAX_SHARES } from "../createInput";
import { formatUsdc, shortAddress } from "../format";
import { createLifafa, errorText } from "../lifafa";
import { claimPath } from "../router";
import { getUsdcStatus } from "../usdc";
import {
  connectWallet,
  disconnectWallet,
  networkNote,
  restoreWallet,
  signWithWallet,
  type ConnectedWallet,
} from "../wallet";

/** What the form needs to know about the wallet. */
type WalletState = {
  wallet?: ConnectedWallet;
  balance?: bigint; // USDC units; undefined = unknown / no trustline
  networkOk: boolean; // false when the wallet says it is NOT on testnet
};

export function renderCreate(root: HTMLElement): void {
  root.innerHTML = `
    <h1>Lifafa</h1>
    <p>Send money to your whole group as one link. The first people to open it each get an equal share.</p>

    <section class="card">
      <h2>1. Your wallet</h2>
      <div id="wallet-body"></div>
    </section>

    <section class="card">
      <h2>2. Your lifafa</h2>
      <form id="create-form" novalidate>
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

  const state: WalletState = { networkOk: true };
  const form = root.querySelector<HTMLFormElement>("#create-form")!;
  const walletBody = root.querySelector<HTMLElement>("#wallet-body")!;
  const resultCard = root.querySelector<HTMLElement>("#result")!;

  const refreshForm = () => updateForm(form, state);
  form.addEventListener("input", refreshForm);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void submit(form, state, resultCard, () => refreshWallet(walletBody, state, refreshForm));
  });

  refreshForm();
  void startWallet(walletBody, state, refreshForm);
}

// ---------- form ----------

function readForm(form: HTMLFormElement) {
  const get = (id: string) => form.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!.value;
  return { amount: get("amount"), shares: get("shares"), expiry: Number(get("expiry")) };
}

function updateForm(form: HTMLFormElement, state: WalletState): void {
  const total = form.querySelector<HTMLElement>("#total")!;
  const error = form.querySelector<HTMLElement>("#form-error")!;
  const button = form.querySelector<HTMLButtonElement>("#create-btn")!;
  if (button.dataset.busy === "1") return;

  const { amount, shares, expiry } = readForm(form);
  const checked = checkCreateInput(amount, shares, expiry, state.balance);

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
  else if (state.balance === undefined) [label, enabled] = ["Needs test USDC (see wallet)", false];
  else if (checked.ok) label = `Lock ${formatUsdc(checked.value.total)} USDC and create`;
  button.textContent = label;
  button.disabled = !enabled;
}

async function submit(
  form: HTMLFormElement,
  state: WalletState,
  resultCard: HTMLElement,
  afterSuccess: () => void,
): Promise<void> {
  const wallet = state.wallet;
  const button = form.querySelector<HTMLButtonElement>("#create-btn")!;
  const status = form.querySelector<HTMLElement>("#create-status")!;
  const error = form.querySelector<HTMLElement>("#form-error")!;
  if (!wallet || button.dataset.busy === "1") return;

  const { amount, shares, expiry } = readForm(form);
  const checked = checkCreateInput(amount, shares, expiry, state.balance);
  if (!checked.ok) return;

  const setBusy = (busy: boolean, text = "") => {
    button.dataset.busy = busy ? "1" : "";
    button.disabled = busy;
    form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((el) => (el.disabled = busy));
    status.textContent = text;
    status.hidden = !text;
  };

  error.hidden = true;
  button.textContent = "Waiting for your wallet…";
  setBusy(true, "Check the amount in your wallet and approve it.");

  try {
    const result = await createLifafa(wallet.address, checked.value, signWithWallet, () => {
      button.textContent = "Sending to testnet…";
      status.textContent = "Signed. Waiting for the network to confirm (a few seconds).";
    });
    setBusy(false);
    showResult(resultCard, result.lifafaId, result.txHash, checked.value.total);
    afterSuccess();
  } catch (err) {
    console.error(err);
    setBusy(false);
    error.textContent = friendlyCreateError(err);
    error.hidden = false;
  }
  updateForm(form, state);
}

function friendlyCreateError(err: unknown): string {
  const text = errorText(err);
  if (/reject|denied|declin|cancel/i.test(text)) return "You cancelled in your wallet. Nothing was sent.";
  if (/network|passphrase/i.test(text) && /mismatch|wrong|different/i.test(text)) {
    return "Your wallet is on a different network. Switch it to Testnet and try again.";
  }
  return `Could not create the lifafa. Nothing was locked. (${text.slice(0, 160)})`;
}

function showResult(card: HTMLElement, lifafaId: bigint, txHash: string, total: bigint): void {
  const link = `${window.location.origin}${claimPath(lifafaId)}`;
  card.innerHTML = `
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

// ---------- wallet card ----------

async function startWallet(box: HTMLElement, state: WalletState, onChange: () => void): Promise<void> {
  const saved = await restoreWallet();
  if (saved) {
    state.wallet = saved;
    await refreshWallet(box, state, onChange);
  } else {
    showDisconnected(box, state, onChange);
  }
}

function showDisconnected(box: HTMLElement, state: WalletState, onChange: () => void, error?: string): void {
  state.wallet = undefined;
  state.balance = undefined;
  state.networkOk = true;
  onChange();
  box.innerHTML = `
    <p class="muted small">Freighter (now called Varial), xBull or LOBSTR, set to <strong>Testnet</strong>.</p>
    <button type="button" class="btn" id="connect">Connect wallet</button>
    <p class="error small" id="connect-error" hidden></p>
  `;
  const errorLine = box.querySelector<HTMLElement>("#connect-error")!;
  if (error) {
    errorLine.textContent = error;
    errorLine.hidden = false;
  }
  box.querySelector<HTMLButtonElement>("#connect")!.addEventListener("click", async () => {
    try {
      state.wallet = await connectWallet();
      await refreshWallet(box, state, onChange);
    } catch (err) {
      console.error(err);
      showDisconnected(box, state, onChange, "Wallet not connected. Open your wallet, unlock it, and try again.");
    }
  });
}

/** Draw the connected wallet and (re)read its network and USDC balance. */
async function refreshWallet(box: HTMLElement, state: WalletState, onChange: () => void): Promise<void> {
  const wallet = state.wallet;
  if (!wallet) return;
  box.innerHTML = `
    <dl>
      <dt>Wallet</dt><dd data-f="name"></dd>
      <dt>Address</dt><dd><a data-f="address" target="_blank" rel="noopener"></a></dd>
      <dt>Test USDC</dt><dd data-f="balance" class="muted">Checking…</dd>
    </dl>
    <p class="note small" data-f="usdc-note" hidden></p>
    <p class="warning small" data-f="network-note" hidden></p>
    <button type="button" class="btn btn-secondary" data-f="disconnect">Disconnect</button>
  `;
  const f = (name: string) => box.querySelector<HTMLElement>(`[data-f="${name}"]`)!;

  f("name").textContent = wallet.walletName;
  const link = f("address") as HTMLAnchorElement;
  link.textContent = shortAddress(wallet.address);
  link.title = wallet.address;
  link.href = `${config.explorerUrl}/account/${encodeURIComponent(wallet.address)}`;

  f("disconnect").addEventListener("click", async () => {
    await disconnectWallet().catch(console.error);
    showDisconnected(box, state, onChange);
  });

  const note = await networkNote(wallet);
  // Only a definite "not Testnet" blocks creating; the LOBSTR note is a caution, not a block.
  state.networkOk = !note || !/not on Testnet/.test(note);
  if (note) {
    f("network-note").textContent = note;
    f("network-note").hidden = false;
  }

  const balance = f("balance");
  const usdcNote = f("usdc-note");
  state.balance = undefined;
  try {
    const status = await getUsdcStatus(wallet.address);
    balance.classList.remove("muted");
    if (status.kind === "ok") {
      state.balance = status.balance;
      balance.textContent = `${formatUsdc(status.balance)} USDC`;
    } else if (status.kind === "noTrustline") {
      balance.textContent = "No USDC trustline";
      balance.classList.add("error");
      usdcNote.textContent =
        "This account has no USDC trustline, so it cannot hold test USDC yet. " +
        `In your wallet, add the asset USDC with issuer ${config.usdc.issuer} (Testnet).`;
      usdcNote.hidden = false;
    } else {
      balance.textContent = "Account not on Testnet";
      balance.classList.add("error");
      usdcNote.textContent =
        "This address does not exist on Testnet yet. Fund it with test XLM first " +
        "(Friendbot, or the 'Fund' button in your wallet), then add a USDC trustline.";
      usdcNote.hidden = false;
    }
  } catch (err) {
    console.error(err);
    balance.textContent = "Could not read balance. Check your internet and reload.";
    balance.classList.add("error");
  }
  onChange();
}
