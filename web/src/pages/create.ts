// Create page: the sender locks USDC and gets a share link.
// Step 3: connect a wallet and show its test USDC balance. The create form comes in step 4.
import { config } from "../config";
import { formatTime, formatUsdc, shortAddress } from "../format";
import { contractErrorName, getLifafa } from "../lifafa";
import { getUsdcStatus } from "../usdc";
import { connectWallet, disconnectWallet, networkNote, restoreWallet, type ConnectedWallet } from "../wallet";

export function renderCreate(root: HTMLElement): void {
  root.innerHTML = `
    <h1>Lifafa</h1>
    <p>Send money to your whole group as one link.</p>

    <section class="card" id="wallet-card">
      <h2>Your wallet</h2>
      <div id="wallet-body"></div>
    </section>

    <p class="muted">Create form: coming in the next step.</p>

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

  const walletBody = root.querySelector<HTMLElement>("#wallet-body")!;
  void startWallet(walletBody);
  void showLifafa(root.querySelector<HTMLElement>("#lifafa-0")!, 0n);
}

// ---------- wallet card ----------

async function startWallet(box: HTMLElement): Promise<void> {
  const saved = await restoreWallet();
  if (saved) void showConnected(box, saved);
  else showDisconnected(box);
}

function showDisconnected(box: HTMLElement, error?: string): void {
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
      const wallet = await connectWallet();
      void showConnected(box, wallet);
    } catch (err) {
      console.error(err);
      showDisconnected(box, "Wallet not connected. Open your wallet, unlock it, and try again.");
    }
  });
}

async function showConnected(box: HTMLElement, wallet: ConnectedWallet): Promise<void> {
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
    showDisconnected(box);
  });

  networkNote(wallet).then((note) => {
    if (note) {
      f("network-note").textContent = note;
      f("network-note").hidden = false;
    }
  });

  const balance = f("balance");
  const usdcNote = f("usdc-note");
  try {
    const status = await getUsdcStatus(wallet.address);
    balance.classList.remove("muted");
    if (status.kind === "ok") {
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
}

// ---------- read-only smoke test from step 2 ----------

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
