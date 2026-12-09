// Create page: the sender locks USDC and gets a share link.
// Step 2: shows lifafa #0 read live from testnet, to prove the bindings work.
// Wallet + form come in steps 3 and 4.
import { config } from "../config";
import { formatTime, formatUsdc, shortAddress } from "../format";
import { contractErrorName, getLifafa } from "../lifafa";

export function renderCreate(root: HTMLElement): void {
  root.innerHTML = `
    <h1>Lifafa</h1>
    <p>Send money to your whole group as one link.</p>
    <p class="muted">Create form: coming in the next steps.</p>

    <section class="card">
      <h2>Testnet check: lifafa #0</h2>
      <div id="lifafa-0" class="muted">Reading from testnet…</div>
      <p class="small muted">
        Contract
        <a href="${config.explorerUrl}/contract/${config.lifafaContractId}" target="_blank" rel="noopener">
          ${shortAddress(config.lifafaContractId)}</a>
      </p>
    </section>
  `;

  void showLifafa(root.querySelector<HTMLElement>("#lifafa-0")!, 0n);
}

async function showLifafa(box: HTMLElement, id: bigint): Promise<void> {
  try {
    const l = await getLifafa(id);
    const total = l.amount_per_share * BigInt(l.share_count);
    box.classList.remove("muted");
    box.innerHTML = `
      <dl>
        <dt>Sender</dt><dd>${shortAddress(l.sender)}</dd>
        <dt>Per share</dt><dd>${formatUsdc(l.amount_per_share)} USDC</dd>
        <dt>Shares claimed</dt><dd>${l.claimed_count} of ${l.share_count}</dd>
        <dt>Total locked at start</dt><dd>${formatUsdc(total)} USDC</dd>
        <dt>Expires</dt><dd>${formatTime(l.expires_at)}</dd>
        <dt>Taken back</dt><dd>${l.refunded ? "Yes" : "No"}</dd>
      </dl>
    `;
  } catch (err) {
    console.error(err);
    const name = contractErrorName(err);
    box.classList.add("error");
    box.textContent = name ? `Contract said: ${name}` : "Could not read from testnet. Check your internet and try again.";
  }
}
