// Claim page, opened from a link like /l/<id>.
// Step 1: show the lifafa (no wallet needed). Connect + claim come in the next steps.
import { chainNow, syncChainTime } from "../chainTime";
import { claimView, formatTimeLeft, type ClaimView } from "../claimView";
import { formatTime, formatUsdc, shortAddress } from "../format";
import { contractErrorName, getLifafa, type Lifafa } from "../lifafa";

const REFRESH_MS = 20_000; // re-read shares left while the lifafa is open

export function renderClaim(root: HTMLElement, lifafaId: bigint): void {
  root.innerHTML = `
    <section class="card envelope" id="lifafa-card">
      <p class="muted">Reading lifafa #<span data-f="id"></span> from testnet…</p>
    </section>
  `;
  root.querySelector<HTMLElement>('[data-f="id"]')!.textContent = lifafaId.toString();
  void load(root.querySelector<HTMLElement>("#lifafa-card")!, lifafaId);
}

let ticker: number | undefined;
let refresher: number | undefined;

async function load(card: HTMLElement, lifafaId: bigint): Promise<void> {
  let lifafa: Lifafa;
  try {
    await syncChainTime().catch(() => undefined); // fall back to this device's clock
    lifafa = await getLifafa(lifafaId);
  } catch (err) {
    console.error(err);
    showProblem(card, contractErrorName(err) === "NotFound"
      ? "This lifafa link does not exist. Check that you have the whole link, or ask the sender to share it again."
      : "Could not read this lifafa from testnet. Check your internet and reload the page.");
    return;
  }

  draw(card, lifafaId, lifafa);

  // Keep the countdown and the shares-left number fresh while it is open.
  window.clearInterval(ticker);
  window.clearInterval(refresher);
  ticker = window.setInterval(() => draw(card, lifafaId, lifafa), 1000);
  refresher = window.setInterval(async () => {
    try {
      lifafa = await getLifafa(lifafaId);
    } catch (err) {
      console.error(err); // keep showing the last good data
    }
  }, REFRESH_MS);
}

function draw(card: HTMLElement, lifafaId: bigint, l: Lifafa): void {
  const view = claimView(l, chainNow());
  if (view.kind !== "open") {
    window.clearInterval(ticker);
    window.clearInterval(refresher);
  }

  card.innerHTML = `
    <p class="muted small">Lifafa #<span data-f="id"></span> · from <span data-f="sender"></span></p>
    <p class="big-amount"><span data-f="amount"></span> USDC <span class="muted">each</span></p>
    <p class="status" data-f="status"></p>
    <p class="muted small" data-f="detail"></p>
    <div data-f="action"></div>
  `;
  const f = (name: string) => card.querySelector<HTMLElement>(`[data-f="${name}"]`)!;
  f("id").textContent = lifafaId.toString();
  f("sender").textContent = shortAddress(l.sender);
  f("sender").title = l.sender;
  f("amount").textContent = formatUsdc(l.amount_per_share);

  const { status, detail } = describe(view, l);
  f("status").textContent = status;
  f("detail").textContent = detail;
  f("status").classList.toggle("status-open", view.kind === "open");

  if (view.kind === "open") {
    f("action").innerHTML = `<p class="note small">Claiming with a Stellar wallet on Testnet comes in the next step.</p>`;
  } else {
    f("action").innerHTML = `<p class="small"><a href="/">Send your own lifafa</a></p>`;
  }
}

function describe(view: ClaimView, l: Lifafa): { status: string; detail: string } {
  const closes = `Closes ${formatTime(l.expires_at)}.`;
  switch (view.kind) {
    case "open":
      return {
        status: `${view.sharesLeft} of ${l.share_count} left · open for ${formatTimeLeft(view.secondsLeft)} more`,
        detail: `${closes} The first ${l.share_count} people to claim each get one equal share.`,
      };
    case "allClaimed":
      return { status: "All shares have been claimed.", detail: `All ${l.share_count} shares are gone.` };
    case "expired":
      return {
        status: "This lifafa has closed.",
        detail: `Time ran out at ${formatTime(l.expires_at)}. ${view.sharesLeft} of ${l.share_count} shares were not claimed; the sender can take them back.`,
      };
    case "takenBack":
      return { status: "This lifafa has closed.", detail: "The sender has taken back the unclaimed money." };
  }
}

function showProblem(card: HTMLElement, message: string): void {
  card.innerHTML = `
    <p class="error" data-f="msg"></p>
    <p class="small"><a href="/">Go to Lifafa</a></p>
  `;
  card.querySelector<HTMLElement>('[data-f="msg"]')!.textContent = message;
}
