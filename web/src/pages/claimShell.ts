// What a claim link shows at once, before the wallet code and the network answer: the cover and
// greeting (both come from the link) and a grey outline of the rest, in its exact place. claim.ts fills it in.
import { CLAIM_SIZES, picture } from "../coverArt";
import { GREETING_NOTE } from "../coverCard";
import { coverFromAddress } from "../covers";
import { greetingFromHash } from "../greeting";
import { knownWallet, passkeyOpen } from "../knownWallet";
import { actionOutline, fingerprintOutline, lifafaOutline, lineOutline, walletOutline } from "../outlines";

export function renderClaimShell(root: HTMLElement, lifafaId: bigint): void {
  const cover = coverFromAddress(location);
  const known = knownWallet(); // a wallet used here before: its part of the page is outlined too
  const app = known === "app";
  const own = greetingFromHash(location.hash);
  root.innerHTML = `
    <div class="wrap claim-grid">
      <div class="claim-cover">${picture(cover.id, { sizes: CLAIM_SIZES })}<span class="pill">Testnet</span></div>
      <div class="claim-side">
        <div id="claim-panel">
          <div class="claim-greeting">
            <h1 class="cover-greeting" dir="auto"></h1>
            <p class="greeting-note" hidden></p>
          </div>
          <section id="lifafa-card">${lifafaOutline(lifafaId)}</section>

          <section id="claim-section">
            <div id="passkey-body">${fingerprintOutline(passkeyOpen(), true)}</div>
            <div id="wallet-option"${app ? "" : " hidden"}>
              <h2 class="option-title">With a wallet app</h2>
              <div id="wallet-body">${app ? walletOutline() : ""}</div>
              <p class="warning small" id="claimer-notice" hidden></p>
              <p class="done small" id="claimer-done" hidden></p>
              <p class="claimer-status claimer-muted" id="claimer-status"${app ? "" : " hidden"}>${app ? lineOutline("Checking this wallet…") : ""}</p>
              <div id="claimer-action">${app ? actionOutline() : ""}</div>
            </div>
          </section>

          <section id="takeback-section" hidden></section>
          <p class="my-lifafas"${known ? "" : " hidden"}><a href="/dashboard">My lifafas</a></p>
        </div>
        <section id="success" hidden></section>
      </div>
    </div>
  `;
  root.querySelector(".cover-greeting")!.textContent = own || cover.greeting; // plain text, never HTML
  const note = root.querySelector<HTMLElement>(".greeting-note")!;
  note.textContent = GREETING_NOTE;
  note.hidden = !own;
}
