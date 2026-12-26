// The dashboard's frame and loading outline, drawn at once. dashboard.ts (wallet and network code) fills it.
// Laptop: a sidebar. Phone: the wallet at the top and the tabs at the bottom.
import { skeletonRows } from "../historyRows";
import { knownWallet } from "../knownWallet";
import { fingerprintOutline, sk } from "../outlines";

export const TABS = [
  { id: "overview", label: "Overview", short: "Overview", icon: "M4 11 L12 4 L20 11 V20 H4 Z" },
  { id: "send", label: "Send a lifafa", short: "Send", icon: "M4 6 H20 V18 H4 Z M4 7 L12 13 L20 7" },
  { id: "sent", label: "Sent", short: "Sent", icon: "M7 17 L17 7 M9 7 H17 V15" },
  { id: "received", label: "Received", short: "Received", icon: "M17 7 L7 17 M15 17 H7 V9" },
] as const;
export type Tab = (typeof TABS)[number]["id"];

export const tabFromHash = (hash: string): Tab => TABS.find((t) => `#${t.id}` === hash)?.id ?? "overview";

const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const tabs = (words: "label" | "short") => TABS.map((t) => `<a href="#${t.id}" data-tab="${t.id}">${icon(t.icon)}<span>${t[words]}</span></a>`).join("");

const card = (name: string, label: string, foot: string) => `
  <div class="stat lift"><p class="stat-label">${label}</p><p class="stat-value" data-value="${name}">${sk(3.6)}</p>
    <div class="stat-foot"><span data-foot="${name}">${foot}</span><span data-act="${name}"></span></div></div>`;
const list = (name: "recent" | "sent" | "received", rows: number) =>
  `<div data-list="${name}"><ul class="rows">${skeletonRows(name === "received" ? "received" : "sent", rows)}</ul></div>`;
const refresh = `<button type="button" class="btn btn-secondary" data-do="refresh">Refresh</button>`;

export function renderDashboardShell(root: HTMLElement): void {
  const known = knownWallet();
  document.body.dataset.view = known ? "app" : "connect";
  root.innerHTML = `
    <aside class="dash-side">
      <a class="home-link" href="/" aria-label="Lifafa home"><img class="logo" src="/brand/logo.svg" alt="Lifafa" width="129" height="36" /></a>
      <nav aria-label="Dashboard">${tabs("label")}</nav>
      <div class="side-wallet">
        <p class="side-address"><b data-address>${sk(6)}</b><span class="pill">Testnet</span></p>
        <p class="side-links"><button type="button" data-do="switch">Switch</button><button type="button" data-do="disconnect">Disconnect</button></p>
      </div>
    </aside>
    <header class="dash-top">
      <a class="home-link" href="/" aria-label="Lifafa home"><img class="logo" src="/brand/logo.svg" alt="Lifafa" width="115" height="32" /></a>
      <span class="pill">Testnet</span>
      <details class="wallet-menu"><summary><span class="sr-only">Wallet</span><span data-address>${sk(5.5)}</span></summary>
        <div><button type="button" data-do="switch">Switch</button><button type="button" data-do="disconnect">Disconnect</button></div></details>
    </header>
    <div class="dash-main" id="dash-main">
      <section class="unfinished" hidden id="unfinished-wrap"><div class="card" id="unfinished" hidden></div></section>

      <section class="connect" id="pane-connect">
        <h1 data-f="connect-title">Connect to see your lifafas</h1>
        <p class="lead">Everything you sent and received, read from the contract. No sign-up.</p>
        <div class="connect-box">
          <div id="connect-passkey">${fingerprintOutline(false, false)}</div>
          <button type="button" class="btn btn-secondary btn-wide" id="connect-app">Use a wallet app</button>
          <p class="muted small center">Freighter (now called Varial), xBull or LOBSTR, set to Testnet. Sending needs a wallet app.</p>
          <p class="error small center" id="connect-error" role="alert" hidden></p>
          <button type="button" class="btn btn-secondary btn-wide" id="connect-back" hidden>Go back</button>
        </div>
      </section>

      <section class="pane" id="pane-overview">
        <div class="pane-head"><h1>Overview</h1>${refresh}<a class="btn" href="#send">Send a lifafa</a></div>
        <div class="stats">
          ${card("balance", "Your balance", "Test money")}
          ${card("open", "Still in open lifafas", sk(4))}
          ${card("takeback", "Ready to take back", sk(4))}
        </div>
        <div class="list-head"><h2 data-f="recent-title">Lifafas you sent</h2><a data-f="recent-all" href="#sent">See all</a></div>
        ${list("recent", 4)}
        <p class="muted small" data-older="sent" hidden>Older lifafas may not appear here. Their own links still open.</p>
      </section>

      <section class="pane" id="pane-send">
        <div class="pane-head"><h1>Send a lifafa</h1></div>
        <div class="card send-note" id="send-note" hidden>
          <h2>Sending needs a wallet app</h2>
          <p>Your fingerprint wallet can receive and hold a share, but it can't send a lifafa yet. Connect Freighter (Varial), xBull or LOBSTR to send.</p>
          <button type="button" class="btn" data-do="use-app">Use a wallet app</button>
        </div>
        <div id="send-body"></div>
      </section>

      <section class="pane" id="pane-sent">
        <div class="pane-head"><h1>Sent</h1>${refresh}</div>
        <p class="muted small">“Copy link” here has no greeting: greetings are only in the link you shared first.</p>
        ${list("sent", 4)}
        <p class="muted small" data-older="sent" hidden>Older lifafas may not appear here. Their own links still open.</p>
        <p class="muted small">Covers and transaction links of lifafas you made here are kept on this device only.
          <button type="button" class="text-button" data-do="clear">Clear history on this device</button></p>
      </section>

      <section class="pane" id="pane-received">
        <div class="pane-head"><h1>Received</h1>${refresh}</div>
        <div class="stat stat-wide"><p class="stat-label">Received in total</p><p class="stat-value" data-value="received">${sk(3.6)}</p></div>
        ${list("received", 4)}
        <p class="muted small" data-older="received" hidden>Older lifafas may not appear here.</p>
        <p class="muted small">Read live from the contract.</p>
      </section>

      <section class="pane" id="pane-takeback">
        <a class="back-link" href="#sent">Back to Sent</a>
        <div class="takeback-box"></div>
      </section>
      <div class="toast dash-problem" id="dash-problem" role="alert" hidden><p></p><button type="button" class="btn btn-small" data-do="refresh">Retry</button></div>
      <p class="toast" id="toast" role="status" hidden></p>
    </div>
    <nav class="dash-tabs" aria-label="Dashboard tabs">${tabs("short")}</nav>
  `;
  showPane(root, tabFromHash(location.hash));
}

/** Show one tab. "takeback" belongs to Sent. */
export function showPane(root: HTMLElement, pane: Tab | "takeback"): void {
  document.body.dataset.pane = pane;
  for (const p of root.querySelectorAll<HTMLElement>(".pane")) p.hidden = p.id !== `pane-${pane}`;
  const tab = pane === "takeback" ? "sent" : pane;
  for (const a of root.querySelectorAll<HTMLElement>("[data-tab]")) {
    if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}
