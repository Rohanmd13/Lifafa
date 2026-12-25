// What a claim link shows at once, before the wallet code and the network answer: the cover and
// greeting (both come from the link) and a shimmering space for the rest. claim.ts fills it in.
import { coverCard } from "../coverCard";
import { coverFromAddress } from "../covers";
import { greetingFromHash } from "../greeting";
import { skeleton } from "../loading";
import { garland } from "./home";

export function renderClaimShell(root: HTMLElement, lifafaId: bigint): void {
  root.innerHTML = `
    <div class="wrap claim-grid">
      <div class="claim-cover">${garland()}</div>
      <div class="claim-side">
        <section class="card envelope" id="lifafa-card"></section>

        <section class="card" id="claim-section" hidden>
          <h2>Claim your share</h2>
          <h3 class="option-title">With your fingerprint or face</h3>
          <div id="passkey-body"></div>
          <p class="divider"><span>or</span></p>
          <h3 class="option-title">With a wallet app</h3>
          <div id="wallet-body"></div>
          <p class="warning small" id="claimer-notice" hidden></p>
          <p class="done small" id="claimer-done" hidden></p>
          <p class="claimer-status" id="claimer-status" hidden></p>
          <div id="claimer-action"></div>
        </section>

        <section class="card" id="takeback-section" hidden></section>
      </div>
    </div>
  `;
  root.querySelector(".claim-cover")!.append(coverCard(coverFromAddress(location).id, greetingFromHash(location.hash), true));
  root.querySelector("#lifafa-card")!.append(skeleton(`Reading lifafa #${lifafaId} from testnet…`, 4));
}
