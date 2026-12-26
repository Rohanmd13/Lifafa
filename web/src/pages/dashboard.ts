// "My lifafas": balance, send, sent and received for the connected wallet (wallet app or fingerprint wallet).
// Amounts and statuses always come from the contract (history.ts). Dates and links are added when known.
// One wallet card (walletCard.ts, never shown) follows the wallet app for every tab, the form and Take back.
import { chainNow, syncChainTime } from "../chainTime";
import { config } from "../config";
import { coverById, DEFAULT_COVER, type CoverId } from "../covers";
import { clearCreatedHere, createdHere } from "../deviceHistory";
import { formatTime, formatUsdc, shortAddress } from "../format";
import {
  moneyInLifafas,
  readEventNotes,
  readHistory,
  receivedTotal,
  sentStatus,
  type EventNotes,
  type Money,
  type WalletHistory,
} from "../history";
import { emptyList, readFailed, receivedRow, sentRow, skeletonRows } from "../historyRows";
import { knownWallet, passkeyOpen, type WalletKind } from "../knownWallet";
import { latestOnly } from "../latest";
import { isSigning, setBusy, setSigning } from "../loading";
import { sk } from "../outlines";
import { loadPendingCreate } from "../pendingCreate";
import { shareLink } from "../router";
import { mountTakeBackCard } from "../takeBackCard";
import { getUsdcBalance } from "../usdc";
import { mountWalletCard, type WalletState } from "../walletCard";
import { renderCreate } from "./create";
import { showPane, tabFromHash } from "./dashboardShell";

const RECENT = 4;
type Active = { kind: WalletKind; address: string };
type Balance = { kind: "loading" } | { kind: "ok"; amount: bigint } | { kind: "none"; why: string };

export function renderDashboard(root: HTMLElement): void {
  const one = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const all = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelectorAll<T>(s);

  let active: Active | undefined;
  let choosing = false; // the "connect" screen is open to pick another wallet
  let history: WalletHistory | undefined;
  let readAt = 0;
  let notes: EventNotes = new Map();
  const reads = latestOnly(); // Refresh or another wallet makes older answers be ignored
  let drawn = ""; // what the lists show now: redraw only when it changes
  let closeTakeBack: (() => void) | undefined;
  let starting = knownWallet() === "passkey"; // the wallet card has nothing to say until that is settled

  // ---------- which wallet ----------

  const card = mountWalletCard(document.createElement("div"), { onChange: onAppWallet, restore: !starting });
  if (starting) {
    void import("../passkeyWallet")
      .then((m) => m.passkeyWallets.restore())
      .catch(() => null)
      .then((w) => {
        starting = false;
        if (active) return; // another wallet was chosen meanwhile
        if (w) setActive({ kind: "passkey", address: w.contractId });
        else showConnect();
      });
  }

  function onAppWallet(state: WalletState): void {
    if (starting) return;
    if (state.wallet) {
      if (active?.kind !== "app" || active.address !== state.wallet.address) setActive({ kind: "app", address: state.wallet.address });
      drawBalance();
    } else if (active?.kind !== "passkey") {
      setActive(undefined);
    }
  }

  function setActive(next: Active | undefined): void {
    active = next;
    choosing = false;
    reads.cancel();
    history = undefined;
    notes = new Map();
    drawn = "";
    if (!isSigning()) leaveTakeBack();
    if (!next) return showConnect();
    for (const a of all("[data-address]")) {
      a.textContent = shortAddress(next.address);
      a.title = next.address;
    }
    one("#send-note").hidden = next.kind === "app";
    one("#send-body").hidden = next.kind !== "app";
    drawLoading();
    showTab();
    void load();
  }

  // ---------- connect screen ----------

  let connectReady = false;
  function showConnect(): void {
    document.body.dataset.view = "connect";
    one('[data-f="connect-title"]').textContent = active ? "Switch wallet" : "Connect to see your lifafas";
    one("#connect-back").hidden = !active;
    one("#connect-error").hidden = true;
    const box = one("#connect-passkey");
    if (connectReady) return;
    connectReady = true;
    void import("../passkeyCard")
      .then((m) =>
        m.mountPasskeyCard(box, {
          fresh: true,
          onWallet: (w) => {
            connectReady = false; // fresh buttons next time
            setActive({ kind: "passkey", address: w.contractId });
            if (card.state.wallet) void card.disconnect(); // one wallet at a time
          },
        }),
      )
      .catch((err) => {
        console.error(err);
        connectReady = false;
        box.innerHTML = `<p class="muted small">Fingerprint wallets couldn't load. Reload the page, or use a wallet app.</p>`;
      });
  }

  async function useApp(): Promise<void> {
    const error = one("#connect-error");
    error.hidden = true;
    try {
      await (card.state.wallet ? card.switchTo() : card.connect());
      if (choosing) {
        choosing = false; // the same wallet was chosen again
        showTab();
      }
    } catch (err) {
      console.error(err);
      if (!active) showConnect();
      error.textContent = "Wallet not connected. Open your wallet, unlock it, and try again.";
      error.hidden = false;
      if (document.body.dataset.view === "app") toast(error.textContent);
    }
  }

  async function disconnect(): Promise<void> {
    // Both kinds, or a reload would open the other one.
    if (passkeyOpen()) await import("../passkeyWallet").then((m) => m.closePasskeyWallet()).catch(console.error);
    active = undefined;
    await card.disconnect();
    setActive(undefined);
  }

  // ---------- reading ----------

  async function load(): Promise<void> {
    const wallet = active;
    if (!wallet) return;
    const current = reads.start();
    one("#dash-problem").hidden = true;
    if (!history) drawLoading(wallet.kind === "passkey"); // after a failed read: the outline again
    busy(true);
    const extra = readEventNotes(wallet.address).catch((err) => {
      console.warn("dates not available:", err); // the lists are complete without them
      return undefined;
    });
    const balance = wallet.kind === "passkey" ? readPasskeyBalance(wallet.address, current) : undefined;
    try {
      const [fresh] = await Promise.all([readHistory(wallet.address), syncChainTime().catch(() => undefined)]);
      if (!current()) return;
      history = fresh;
      readAt = chainNow();
      drawLists();
      const found = await extra;
      if (!current()) return;
      if (found) notes = found;
      drawLists();
    } catch (err) {
      console.error(err);
      if (current()) drawProblem();
    }
    await balance;
    if (current()) busy(false);
  }

  async function readPasskeyBalance(address: string, current: () => boolean): Promise<void> {
    const b = await getUsdcBalance(address).then(
      (amount): Balance => ({ kind: "ok", amount }),
      (): Balance => ({ kind: "none", why: "Couldn't read it. Tap Refresh." }),
    );
    if (current()) putBalance(b);
  }

  const refresh = () => {
    if (active?.kind === "app") void card.refresh();
    void load();
  };

  function busy(on: boolean): void {
    for (const b of all<HTMLButtonElement>('[data-do="refresh"]')) {
      b.disabled = on;
      setBusy(b, on);
    }
  }

  // ---------- drawing ----------

  const put = (kind: "value" | "foot" | "act", name: string, html: string) => {
    const box = one(`[data-${kind}="${name}"]`);
    if (box.innerHTML !== html) box.innerHTML = html;
  };

  function putBalance(b: Balance): void {
    put("value", "balance", b.kind === "loading" ? sk(3.6) : b.kind === "ok" ? `${formatUsdc(b.amount)} USDC` : "–");
    put("foot", "balance", b.kind === "none" ? b.why : "Test money");
  }

  function drawBalance(): void {
    const { usdc, usdcFailed, networkOk } = card.state;
    if (!networkOk) return putBalance({ kind: "none", why: "Your wallet is not on Testnet." });
    if (usdcFailed) return putBalance({ kind: "none", why: "Couldn't read it. Tap Refresh." });
    if (!usdc) return; // reading: keep the outline, or the last amount of this same wallet
    if (usdc.kind === "ok") return putBalance({ kind: "ok", amount: usdc.balance });
    putBalance({ kind: "none", why: "Not set up for USDC yet. See Send." });
  }

  function drawLoading(balanceToo = true): void {
    if (balanceToo) putBalance({ kind: "loading" });
    for (const name of ["open", "takeback"]) {
      put("value", name, sk(3.6));
      put("foot", name, sk(4));
      put("act", name, "");
    }
    put("value", "received", sk(3.6));
    one('[data-f="recent-title"]').textContent = "Lifafas you sent";
    one('[data-list="recent"]').innerHTML = `<ul class="rows">${skeletonRows("sent", RECENT)}</ul>`;
    one('[data-list="sent"]').innerHTML = `<ul class="rows">${skeletonRows("sent", RECENT)}</ul>`;
    one('[data-list="received"]').innerHTML = `<ul class="rows">${skeletonRows("received", RECENT)}</ul>`;
    for (const p of all("[data-older]")) p.hidden = true;
  }

  function drawProblem(): void {
    if (history) {
      // Keep the last good answer, and say how old it is.
      const box = one("#dash-problem");
      box.querySelector("p")!.textContent = `Couldn't refresh. This is what was read at ${formatTime(readAt)}.`;
      box.hidden = false;
      return;
    }
    for (const name of ["open", "takeback", "received"]) put("value", name, "–");
    for (const name of ["open", "takeback"]) put("foot", name, "Not read yet");
    for (const l of all("[data-list]")) l.innerHTML = readFailed;
  }

  function drawLists(): void {
    if (!history) return;
    const now = chainNow();
    const { sent, received, unread } = history;
    const here = createdHere();
    const cover = (id: bigint): CoverId => here.get(id.toString())?.cover ?? DEFAULT_COVER;
    const signature = JSON.stringify([
      [...here],
      sent.map((l) => [`${l.id}`, l.claimed_count, sentStatus(l, now).status, cover(l.id)]),
      received.map((l) => [`${l.id}`, cover(l.id)]),
      [...notes.keys()],
      unread,
    ]);
    if (signature === drawn) return;
    drawn = signature;

    const money = moneyInLifafas(sent, now);
    const which = (m: Money) => (m.ids.length === 0 ? "None" : m.ids.length === 1 ? `Lifafa #${m.ids[0]}` : `${m.ids.length} lifafas`);
    put("value", "open", `${formatUsdc(money.open.amount)} USDC`);
    put("foot", "open", which(money.open));
    put("value", "takeback", `${formatUsdc(money.takeBack.amount)} USDC`);
    put("foot", "takeback", which(money.takeBack));
    const ids = money.takeBack.ids;
    put("act", "takeback", ids.length === 1 ? `<button type="button" class="btn btn-small" data-takeback="${ids[0]}">Take back</button>` : ids.length ? `<a class="btn btn-small" href="#sent">See them</a>` : "");
    put("value", "received", `${formatUsdc(receivedTotal(received))} USDC`);

    const sentRows = sent.map((l) => sentRow(l, now, cover(l.id)));
    const receivedRows = received.map((l) => receivedRow(l, now, cover(l.id), notes.get(`claimed:${l.id}`)?.at));
    const list = (rows: string[], empty: string) => (rows.length ? `<ul class="rows">${rows.join("")}</ul>` : empty);
    const noneSent = emptyList(unread.sent ? "No recent lifafas sent from this wallet" : "No lifafas sent from this wallet yet", "Lock some test USDC, share one link, and follow it here.", active?.kind === "app");
    const noneReceived = emptyList(unread.received ? "No recent shares received by this wallet" : "Nothing received by this wallet yet", "When you claim a share with this wallet, it shows up here.", false);
    one('[data-list="sent"]').innerHTML = list(sentRows, noneSent);
    one('[data-list="received"]').innerHTML = list(receivedRows, noneReceived);
    const showReceived = !sent.length && received.length > 0;
    one('[data-f="recent-title"]').textContent = showReceived ? "Lifafas you received" : "Lifafas you sent";
    const seeAll = one<HTMLAnchorElement>('[data-f="recent-all"]');
    seeAll.hash = showReceived ? "#received" : "#sent";
    seeAll.hidden = !sent.length && !received.length;
    one('[data-list="recent"]').innerHTML = list((showReceived ? receivedRows : sentRows).slice(0, RECENT), noneSent);
    for (const p of all("[data-older]")) p.hidden = !(p.dataset.older === "received" ? unread.received : unread.sent);

    for (const a of all<HTMLAnchorElement>("[data-tx]")) {
      const id = a.dataset.tx!;
      const isSent = !!a.closest(".row-sent");
      const tx = isSent ? (notes.get(`created:${id}`)?.tx ?? here.get(id)?.tx) : notes.get(`claimed:${id}`)?.tx;
      if (!tx) continue;
      a.href = `${config.explorerUrl}/tx/${encodeURIComponent(tx)}`;
      a.setAttribute("aria-label", `Receipt: transaction of lifafa #${id}`);
      a.hidden = false;
    }
  }

  function toast(text: string): void {
    const t = one("#toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (t.hidden = true), 5000);
  }
  let toastTimer = 0;

  // ---------- tabs ----------

  let sendReady = false;
  function mountSend(): void {
    if (sendReady) return;
    sendReady = true;
    renderCreate(root, {
      card,
      onCreated: () => {
        document.body.dataset.view = "app"; // also when it was found again without a wallet connected
        if (location.hash !== "#send") location.hash = "#send";
        showPane(root, "send");
        if (active) void load();
      },
    });
  }

  function showTab(): void {
    const tab = tabFromHash(location.hash);
    if (!active || choosing) return showConnect();
    document.body.dataset.view = "app";
    leaveTakeBack();
    if (tab === "send") mountSend();
    showPane(root, tab);
  }

  // ---------- take back ----------

  function openTakeBack(id: bigint): void {
    if (!active || active.kind !== "app") return;
    leaveTakeBack();
    const box = one(".takeback-box");
    showPane(root, "takeback");
    scrollTo({ top: 0, behavior: "instant" });
    closeTakeBack = mountTakeBackCard(box, {
      lifafaId: id,
      sender: active.address, // only this wallet's own lifafas have the button
      card,
      onChanged: load,
      onDone: (panel) => {
        box.replaceChildren(panel);
        scrollTo({ top: 0, behavior: "instant" });
        panel.querySelector<HTMLElement>(".won-title")?.focus({ preventScroll: true });
      },
    });
  }

  function leaveTakeBack(): void {
    if (!closeTakeBack) return;
    closeTakeBack();
    closeTakeBack = undefined;
    setSigning(false);
    one(".takeback-box").replaceChildren();
    showPane(root, tabFromHash(location.hash));
  }

  async function copyLink(id: bigint, button: HTMLButtonElement): Promise<void> {
    const link = shareLink(id, undefined, coverById(createdHere().get(id.toString())?.cover).id);
    try {
      await navigator.clipboard.writeText(link);
      button.textContent = "Copied!";
      setTimeout(() => (button.textContent = "Copy link"), 2000);
      toast("Link copied. It has no greeting.");
    } catch {
      toast(`Copy this link (it has no greeting): ${link}`);
    }
  }

  root.addEventListener("click", (e) => {
    // A link to the tab that is already open (from the Take back screen, say) changes no address: act on it here.
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href*='#']:not(.back-link)");
    if (link && link.pathname === location.pathname && link.hash === location.hash && !isSigning()) showTab();
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button, a.back-link");
    if (!b) return;
    if (b.classList.contains("back-link")) {
      e.preventDefault();
      if (isSigning()) return toast("Finish or cancel in your wallet first.");
      if (location.hash === "#sent") showTab();
      else location.hash = "#sent";
      return;
    }
    if (b.dataset.takeback) return openTakeBack(BigInt(b.dataset.takeback));
    if (b.dataset.copy) return void copyLink(BigInt(b.dataset.copy), b);
    const todo = b.dataset.do;
    if (!todo) return;
    b.closest("details")?.removeAttribute("open");
    if (todo === "refresh") return refresh();
    if (todo === "clear") {
      clearCreatedHere();
      drawLists();
      return toast("Cleared. Your lifafas themselves are not changed.");
    }
    if (isSigning()) return toast("Finish or cancel in your wallet first.");
    if (todo === "use-app") return void useApp();
    if (todo === "disconnect") return void disconnect();
    if (todo === "switch") {
      choosing = true;
      showConnect();
    }
  });
  one("#connect-app").addEventListener("click", () => void useApp());
  one("#connect-back").addEventListener("click", () => {
    choosing = false;
    showTab();
  });
  window.addEventListener("hashchange", () => {
    if (isSigning() && closeTakeBack) return; // the wallet is asking: stay with it
    showTab();
    scrollTo({ top: 0, behavior: "instant" });
  });

  // An open lifafa closes while the page is open: its status and button follow the network's clock.
  setInterval(drawLists, 15_000);
  if (loadPendingCreate()) mountSend(); // "Your last lifafa": works without a wallet
}
