// What a claim link shows at once, before the wallet code and the network answer: the cover and
// greeting (both come from the link) and a shimmering space for the rest. claim.ts fills it in.
import { coverArt, coverColor } from "../coverArt";
import { GREETING_NOTE } from "../coverCard";
import { coverFromAddress } from "../covers";
import { greetingFromHash } from "../greeting";
import { skeleton } from "../loading";

export function renderClaimShell(root: HTMLElement, lifafaId: bigint): void {
  const cover = coverFromAddress(location);
  const own = greetingFromHash(location.hash);
  root.innerHTML = `
    <div class="wrap claim-grid">
      <div class="claim-cover" style="background:${coverColor(cover.id)}">${coverArt(cover.id)}<span class="pill">Testnet</span></div>
      <div class="claim-side">
        <div id="claim-panel">
          <div class="claim-greeting">
            <h1 class="cover-greeting" dir="auto"></h1>
            <p class="greeting-note" hidden></p>
          </div>
          <section id="lifafa-card"></section>

          <section id="claim-section" hidden>
            <div id="passkey-body"></div>
            <div id="wallet-option" hidden>
              <h2 class="option-title">With a wallet app</h2>
              <div id="wallet-body"></div>
              <p class="warning small" id="claimer-notice" hidden></p>
              <p class="done small" id="claimer-done" hidden></p>
              <p class="claimer-status" id="claimer-status" hidden></p>
              <div id="claimer-action"></div>
            </div>
          </section>

          <section id="takeback-section" hidden></section>
          <p class="my-lifafas" hidden><a href="/dashboard">My lifafas</a></p>
        </div>
        <section id="success" hidden></section>
      </div>
    </div>
  `;
  root.querySelector(".cover-greeting")!.textContent = own || cover.greeting; // plain text, never HTML
  const note = root.querySelector<HTMLElement>(".greeting-note")!;
  note.textContent = GREETING_NOTE;
  note.hidden = !own;
  root.querySelector("#passkey-body")!.append(skeleton("Getting the claim buttons ready…", 3));
  root.querySelector("#lifafa-card")!.append(skeleton(`Reading lifafa #${lifafaId} from testnet…`, 4));
}
