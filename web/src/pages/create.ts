// Create form, the Send tab of the dashboard (dashboard.ts owns the wallet card): pick a cover and greeting, fill the form, CHECK the summary, sign,
// get the share link. Nothing is signed before the summary's own button is tapped.
// A wallet that isn't ready gets "Get test XLM" / "Add USDC to my wallet" (setupButtons.ts).
// If the network is slow after signing: "Check again" (pendingTx.ts), never a blind second try.
import { chainNow } from "../chainTime";
import { claimerMessage } from "../claimerCheck";
import { config } from "../config";
import { coverCard } from "../coverCard";
import { coverById, COVERS, DEFAULT_COVER, type CoverId } from "../covers";
import { checkCreateInput, DEFAULT_EXPIRY_SECONDS, EXPIRY_OPTIONS, MAX_SHARES, type CreateInput } from "../createInput";
import { formatTime, formatUsdc, shortAddress } from "../format";
import { cleanGreeting, GREETING_MAX, greetingLength } from "../greeting";
import { createLifafa, errorText, isUserRejection } from "../lifafa";
import { rememberCreated } from "../deviceHistory";
import { setBusy, setSigning } from "../loading";
import { forgetPendingCreate, loadPendingCreate, rememberPendingCreate } from "../pendingCreate";
import { showPending } from "../pendingTx";
import { shareLink } from "../router";
import { TxDidNotHappenError, TxNotConfirmedError } from "../sendTx";
import { showFriendbotButton, showTrustlineButton, type SetupContext } from "../setupButtons";
import { usdcBalance, type WalletCard, type WalletState } from "../walletCard";
import { WALLET_CHANGED_MESSAGE, WalletAccountChangedError } from "../walletSync";

export type CreateOptions = {
  /** The dashboard's wallet card: the wallet this form sends from. */
  card: WalletCard;
  /** A lifafa is ready and its link is on screen (also one found again after the page was closed). */
  onCreated: () => void;
};

export function renderCreate(root: HTMLElement, { card, onCreated }: CreateOptions): void {
  root.querySelector("#send-body")!.innerHTML = `
    <div class="send-grid" id="form-step">
      <section class="card" id="wallet-card" hidden>
        <h2>Set up your wallet</h2>
        <p class="warning small" id="setup-notice" hidden></p>
        <p class="done small" id="setup-done" hidden></p>
        <p class="claimer-status claimer-blocked" id="setup-line" hidden></p>
        <div id="setup-action"></div>
      </section>

      <aside class="live-preview" aria-label="Preview of what your group will see">
        <div class="preview-card">
          <div id="cover-preview"></div>
          <p class="preview-row"><b><span id="preview-amount"></span> USDC each</b><span id="preview-status"></span></p>
          <p class="preview-button" aria-hidden="true">Claim with fingerprint</p>
        </div>
        <p class="preview-title">What your group will see</p>
      </aside>

      <section class="card" id="form-card">
      <form id="create-form" novalidate>
        <fieldset class="cover-picker">
          <legend>Occasion</legend>
          ${COVERS.map(
            (c) => `<label class="cover-option">
              <input type="radio" name="cover" value="${c.id}"${c.id === DEFAULT_COVER ? " checked" : ""} />
              <span class="cover-name" title="${c.label}">${c.label.replace(/ \(.*/, "")}</span>
            </label>`,
          ).join("")}
        </fieldset>

        <label for="greeting">Greeting <span class="muted">(optional)</span></label>
        <input id="greeting" name="greeting" autocomplete="off" maxlength="400" aria-describedby="greeting-help" />
        <p class="muted small field-help" id="greeting-help"><span id="greeting-count"></span> It travels only inside the link, so anyone with the link can read it.</p>

        <div class="pair">
          <div>
            <label for="amount">Each person gets <span class="sr-only">(USDC)</span></label>
            <div class="with-unit"><input id="amount" name="amount" inputmode="decimal" autocomplete="off" placeholder="1" value="1" /><span aria-hidden="true">USDC</span></div>
          </div>
          <div>
            <label for="shares">People <span class="muted">(1–${MAX_SHARES})</span></label>
            <input id="shares" name="shares" inputmode="numeric" autocomplete="off" placeholder="5" value="5" />
          </div>
        </div>

        <label for="expiry">Open for</label>
        <select id="expiry" name="expiry">
          ${EXPIRY_OPTIONS.map(
            (o) => `<option value="${o.seconds}"${o.seconds === DEFAULT_EXPIRY_SECONDS ? " selected" : ""}>${o.label}</option>`,
          ).join("")}
        </select>

        <p class="total" id="total"></p>
        <p class="error small" id="form-error" hidden></p>
        <button type="submit" class="btn btn-wide" id="create-btn" disabled>Connect a wallet first</button>
      </form>
      </section>
    </div>

    <section class="card step-card" id="confirm" hidden></section>

    <section class="card step-card" id="result" hidden></section>
  `;

  const el = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  const form = root.querySelector<HTMLFormElement>("#create-form")!;
  let busy = false;
  const page: Page = {
    form,
    confirm: el("confirm"),
    result: el("result"),
    get busy() {
      return busy;
    },
    set busy(on: boolean) {
      setSigning((busy = on)); // the dashboard won't switch wallets meanwhile
    },
    onCreated,
    show: (step) => {
      document.body.dataset.step = step; // which step is on screen
      el("form-step").hidden = step !== "form"; // the summary names the wallet itself
      el("confirm").hidden = step !== "confirm";
      el("result").hidden = step !== "result";
    },
  };

  const onWallet = (state: WalletState) => {
    // Another wallet, network or balance while reading the summary: back to the form, to look again.
    if (!page.confirm.hidden && !page.busy) page.show("form");
    updateForm(form, state);
    updateSetup(root, state);
  };
  setupCard = card;
  card.listen(onWallet);
  onWallet(card.state);
  const refreshForm = () => {
    updateForm(form, card.state);
    updatePreview(root);
  };
  form.addEventListener("input", refreshForm);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    review(page, card);
  });
  refreshForm();
  offerUnfinished(document.querySelector<HTMLElement>("#unfinished")!, page);
}

type Page = {
  form: HTMLFormElement;
  confirm: HTMLElement;
  result: HTMLElement;
  /** True from the tap on "Lock …" until the ending is known. */
  busy: boolean;
  onCreated: () => void;
  show: (step: "form" | "confirm" | "result") => void;
};

/** The cover with the greeting, as the group will see it. Redrawn only when it changes. */
function updatePreview(root: HTMLElement): void {
  const { cover, greeting } = readForm(root.querySelector<HTMLFormElement>("#create-form")!);
  const typed = root.querySelector<HTMLInputElement>("#greeting")!;
  typed.placeholder = coverById(cover).greeting;
  const left = GREETING_MAX - greetingLength(typed.value);
  const count = root.querySelector<HTMLElement>("#greeting-count")!;
  count.textContent = left >= 0 ? `${left} of ${GREETING_MAX} characters left.` : `Only the first ${GREETING_MAX} characters are used.`;
  count.classList.toggle("error", left < 0);

  // The amount and people, as on the claim page.
  const { amount, shares, expiry } = readForm(root.querySelector<HTMLFormElement>("#create-form")!);
  const checked = checkCreateInput(amount, shares, expiry);
  const put = (id: string, text: string) => {
    const line = root.querySelector<HTMLElement>(`#${id}`)!;
    if (line.textContent !== text) line.textContent = text;
  };
  put("preview-amount", checked.ok ? formatUsdc(checked.value.amountPerShare) : "–");
  put("preview-status", checked.ok ? `${checked.value.shareCount} of ${checked.value.shareCount} left` : "");

  const box = root.querySelector<HTMLElement>("#cover-preview")!;
  const key = `${cover} ${greeting}`;
  if (box.dataset.shows === key) return;
  box.dataset.shows = key;
  box.replaceChildren(coverCard(cover, greeting));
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
  // Only on screen when there is something to do or to know (the sidebar shows the wallet itself).
  el("wallet-card").hidden = !wallet || !(state.note || state.usdcFailed || (usdc && usdc.kind !== "ok") || !done.hidden);
  if (wallet && (state.note || state.usdcFailed)) {
    line.textContent = state.note ?? "Could not read your balance. Check your internet, then tap Refresh.";
    line.hidden = false;
  }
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
  return { amount: get("amount"), shares: get("shares"), expiry: Number(get("expiry")), cover, greeting: cleanGreeting(get("greeting")) };
}

function updateForm(form: HTMLFormElement, state: WalletState): void {
  const total = form.querySelector<HTMLElement>("#total")!;
  const error = form.querySelector<HTMLElement>("#form-error")!;
  const button = form.querySelector<HTMLButtonElement>("#create-btn")!;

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

  let label = "Review your lifafa";
  let enabled = checked.ok;
  if (!state.wallet) [label, enabled] = ["Connect a wallet first", false];
  else if (!state.networkOk) [label, enabled] = ["Switch your wallet to Testnet", false];
  else if (usdcBalance(state) === undefined) [label, enabled] = [state.usdc || state.usdcFailed ? "Set up your wallet first" : "Checking your wallet…", false];
  button.textContent = label;
  button.disabled = !enabled;
}

// ---------- check before signing ----------

type Draft = { input: CreateInput; cover: CoverId; greeting: string };

/** Step 3: show exactly what will be locked. Nothing is signed here. */
function review(page: Page, card: WalletCard): void {
  const { wallet } = card.state;
  const { amount, shares, expiry, cover, greeting } = readForm(page.form);
  const checked = checkCreateInput(amount, shares, expiry, usdcBalance(card.state));
  if (page.busy || !wallet || !card.state.networkOk || !checked.ok) return;
  const draft: Draft = { input: checked.value, cover, greeting };
  const v = checked.value;

  page.confirm.innerHTML = `
    <div data-f="cover"></div>
    <div class="step-body">
    <h2>Check and confirm</h2>
    <p class="big-amount"><span data-f="total"></span> USDC</p>
    <p class="center muted">will be locked from your wallet <span data-f="wallet"></span></p>
    <dl class="summary">
      <dt>Each person gets</dt><dd data-f="each"></dd>
      <dt>Shares</dt><dd data-f="shares"></dd>
      <dt>Closes</dt><dd data-f="closes"></dd>
    </dl>
    <p class="note small">Anyone with the link can claim, one share per wallet. After it closes, you can take back whatever is left. You can't cancel it before then.</p>
    <p class="error small" data-f="err" role="alert" hidden></p>
    <div data-f="action">
      <button type="button" class="btn btn-wide btn-claim" id="confirm-btn"></button>
      <button type="button" class="btn btn-secondary btn-wide" id="confirm-back">Go back and edit</button>
    </div>
    <p class="muted small center" id="create-status" role="status" hidden></p>
    </div>
  `;
  const f = (name: string) => page.confirm.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  f("cover").append(coverCard(cover, greeting));
  f("total").textContent = formatUsdc(v.total);
  f("wallet").textContent = shortAddress(wallet.address);
  f("wallet").title = wallet.address;
  f("each").textContent = `${formatUsdc(v.amountPerShare)} USDC`;
  f("shares").textContent = `${v.shareCount} ${v.shareCount === 1 ? "person" : "people"}`;
  const open = EXPIRY_OPTIONS.find((o) => o.seconds === v.expirySeconds)?.label ?? `${v.expirySeconds} seconds`;
  f("closes").textContent = `about ${formatTime(BigInt(chainNow() + v.expirySeconds))} (${open} after you approve)`;
  const go = page.confirm.querySelector<HTMLButtonElement>("#confirm-btn")!;
  go.textContent = `Lock ${formatUsdc(v.total)} USDC and create`;
  go.addEventListener("click", () => void submit(page, card, wallet.address, draft));
  page.confirm.querySelector("#confirm-back")!.addEventListener("click", () => {
    if (page.busy) return;
    page.show("form");
    page.form.scrollIntoView({ block: "start", behavior: "instant" });
  });
  page.show("confirm");
  page.confirm.scrollIntoView({ block: "start", behavior: "instant" });
}

async function submit(page: Page, card: WalletCard, address: string, draft: Draft): Promise<void> {
  if (page.busy) return; // a double tap can't sign or send twice
  page.busy = true;
  const q = <T extends HTMLElement>(s: string) => page.confirm.querySelector<T>(s)!;
  const [button, back, status, error] = [q<HTMLButtonElement>("#confirm-btn"), q<HTMLButtonElement>("#confirm-back"), q("#create-status"), q('[data-f="err"]')];
  const label = button.textContent;
  const total = draft.input.total;

  const say = (buttonText: string, statusText = "") => {
    button.disabled = true;
    setBusy(button, true);
    back.hidden = true;
    button.textContent = buttonText;
    status.textContent = statusText;
    status.hidden = !statusText;
  };
  const stop = (message: string) => {
    page.busy = false;
    button.disabled = false;
    setBusy(button, false);
    back.hidden = false;
    button.textContent = label;
    status.hidden = true;
    error.textContent = message;
    error.hidden = false;
  };
  const done = (lifafaId: bigint, txHash: string) => {
    page.busy = false;
    showResult(page, lifafaId, txHash, total, draft.cover, draft.greeting);
    forgetPendingCreate(); // the link is on screen now
    void card.refresh(); // new USDC balance
  };

  error.hidden = true;
  say("Checking your wallet…");
  try {
    // Is the wallet still on the account (and network) in the summary? If not, don't sign.
    if (!(await card.confirmAccount()) || card.state.wallet?.address !== address) {
      page.busy = false;
      page.show("form");
      const formError = page.form.querySelector<HTMLElement>("#form-error")!;
      formError.textContent = WALLET_CHANGED_MESSAGE;
      formError.hidden = false;
      return;
    }
    say("Waiting for your wallet…", "Check the amount in your wallet and approve it.");
    const result = await createLifafa(
      address,
      draft.input,
      card.signer(),
      () => say("Locking your money…", "Approved. Waiting for the network (a few seconds). Please keep this page open."),
      (hash, validUntil) => rememberPendingCreate({ hash, validUntil, total: total.toString(), cover: draft.cover }),
    );
    done(result.lifafaId, result.txHash);
  } catch (err) {
    console.error(err);
    if (err instanceof TxNotConfirmedError) {
      // It may still go through. Stay on this step: only "Check again", no second signature.
      status.hidden = true;
      const action = q('[data-f="action"]');
      const old = [...action.childNodes];
      showPending(action, err, {
        onConfirmed: (r) => {
          if (r.value !== undefined) done(r.value, r.hash);
        },
        onDidNotHappen: (why) => {
          forgetPendingCreate();
          action.replaceChildren(...old);
          stop(`${why} Nothing was locked, so you can safely try again.`);
        },
      });
      return;
    }
    forgetPendingCreate();
    stop(friendlyCreateError(err));
    if (err instanceof WalletAccountChangedError) {
      await card.confirmAccount(); // show the new account
      page.show("form");
    }
  }
}

/** Only for errors where it is certain that nothing was locked (see sendTx.ts). */
function friendlyCreateError(err: unknown): string {
  if (err instanceof WalletAccountChangedError) return WALLET_CHANGED_MESSAGE;
  if (err instanceof TxDidNotHappenError) return `${err.message} Nothing was locked, so you can safely try again.`;
  if (isUserRejection(err)) return "You cancelled in your wallet. Nothing was sent.";
  const text = errorText(err);
  if (/network|passphrase/i.test(text) && /mismatch|wrong|different/i.test(text)) {
    return "Your wallet is on a different network. Switch it to Testnet and try again.";
  }
  return `Could not create the lifafa. Nothing was locked. (${text.slice(0, 160)})`;
}

/** The page was closed before the network answered: find that lifafa again, so its link isn't lost. */
function offerUnfinished(box: HTMLElement, page: Page): void {
  const p = loadPendingCreate();
  if (!p) return;
  box.innerHTML = `
    <h2>Your last lifafa</h2>
    <p>You approved a lifafa of <strong data-f="total"></strong> USDC here, but the page closed before the network answered.</p>
    <div data-f="check"></div>
    <p class="error small" data-f="ended" hidden></p>
    <button type="button" class="btn btn-secondary" data-f="forget">Remove this message</button>
  `;
  const f = (name: string) => box.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  f("total").textContent = formatUsdc(BigInt(p.total));
  showPending(f("check"), p, {
    onConfirmed: (r) => {
      if (r.value === undefined) return;
      box.hidden = true;
      showResult(page, r.value, r.hash, BigInt(p.total), coverById(p.cover).id, "");
      forgetPendingCreate();
    },
    onDidNotHappen: (why) => {
      forgetPendingCreate();
      f("check").replaceChildren();
      f("ended").textContent = `${why} Nothing was locked.`;
      f("ended").hidden = false;
    },
  });
  f("forget").addEventListener("click", () => {
    forgetPendingCreate();
    box.hidden = true;
  });
  const wrap = box.parentElement!;
  wrap.hidden = box.hidden = false;
}

// ---------- ready to share ----------

function showResult(page: Page, lifafaId: bigint, txHash: string, total: bigint, cover: CoverId, greeting: string): void {
  const link = shareLink(lifafaId, undefined, cover, greeting);
  const card = page.result;
  card.innerHTML = `
    <div data-f="cover"></div>
    <div class="step-body">
    <h2 class="center result-title">Lifafa #<span data-f="id"></span> is ready</h2>
    <p class="center"><strong><span data-f="total"></span> USDC</strong> is locked. Share this link with your group:</p>
    <input class="share-link" data-f="link" readonly aria-label="Share link" />
    <button type="button" class="btn btn-wide btn-claim" data-f="copy">Copy link</button>
    <p class="note small">You can always find this in <a href="#sent">Sent</a>, and take back what is left there after it closes. Links copied there don't include your greeting.</p>
    <p class="small link-row">
      <a data-f="open" target="_blank" rel="noopener">Open the link</a>
      <a data-f="tx" target="_blank" rel="noopener">View transaction</a>
      <a href="#send" data-f="again">Send another</a>
    </p>
    </div>
  `;
  const f = <T extends HTMLElement>(name: string) => card.querySelector<T>(`[data-f="${name}"]`)!;
  f("cover").append(coverCard(cover, greeting));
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
    setTimeout(() => (copy.textContent = "Copy link"), 2000);
  });

  f("again").addEventListener("click", () => page.show("form"));

  rememberCreated(lifafaId, cover, txHash); // number, cover and transaction only: never the greeting
  page.show("result");
  page.onCreated();
  card.scrollIntoView({ block: "start", behavior: "instant" });
}
