// The home page around the create form: hero, how it works, safety, about. Text and drawings only, no
// wallet code, so it appears fast. The form itself (create.ts) loads right after and fills #send-body.
import { skeleton } from "../loading";
import { aboutScene, garlandLoops, garlandStrings, heroScene, icons, stepClaim, stepLock, stepShare } from "../scenes";

export const REPO_URL = "https://github.com/Rohanmd13/Lifafa";
// Written out, not read from config.ts, which would pull the Stellar library into the first download.
// home.test.ts checks that it is the contract the app uses.
export const CONTRACT_URL = "https://stellar.expert/explorer/testnet/contract/CC36252ASJETXEMRK5KDPCIVRG7T3FGIVHSNBNMC7J77HFMWFJTHYCFV";

export const garland = (): string =>
  `<div class="garland" aria-hidden="true"><div class="garland-strings" style='background-image:${garlandStrings()}'></div><div style='background-image:${garlandLoops()}'></div></div>`;

const steps = [
  [stepLock(), "Lock the money", "Choose how much each person gets and how many people. A smart contract holds the total, not us."],
  [stepShare(), "Share one link", "Send it to your WhatsApp or Telegram group. The first people to claim get one equal share each."],
  [stepClaim(), "Friends claim with a fingerprint", "No app to install. After closing time, you can take back whatever nobody claimed."],
];
const safety = [
  [icons.rules, "Money moves only by the contract's rules", "One equal share per wallet, or back to the sender. There is no admin key."],
  [icons.keys, "Lifafa never holds your keys", "You approve in your own wallet, or with your fingerprint or face."],
  [icons.fees, "Claim fees are sponsored", "If the sponsor is ever unavailable, you're told before you pay."],
  [icons.back, "Unclaimed shares come back", "After closing time, the sender taps Take back. Nobody else can."],
];

export function renderHome(root: HTMLElement): void {
  root.innerHTML = `
    <section class="wrap unfinished" hidden id="unfinished-wrap"><div class="card" id="unfinished" hidden></div></section>
    <section class="hero">
      ${garland()}
      <div class="wrap hero-grid">
        <div class="hero-text">
          <h1>One link.<br />A share for everyone.</h1>
          <p class="lead">Send money to your whole group as one link. The first people to claim it each get an equal share.</p>
          <p class="hero-buttons"><a class="btn btn-gold" href="#send">Send a lifafa</a><a class="btn btn-ghost" href="#how">How it works</a></p>
          <ul class="trust"><li>Testnet, no real money</li><li>Non-custodial</li><li>No seed phrase</li></ul>
        </div>
        <div class="hero-art">${heroScene()}</div>
      </div>
    </section>

    <section class="wrap section" id="how">
      <h2>How it works</h2>
      <ol class="steps">${steps.map(([art, title, text], i) => `<li class="step">${art}<h3>${i + 1}. ${title}</h3><p>${text}</p></li>`).join("")}</ol>
    </section>

    <section class="send section" id="send"><div class="wrap" id="send-body"><h2>Send a lifafa</h2></div></section>

    <section class="safety section" id="safety">
      <div class="wrap">
        <h2>Who can move the money</h2>
        <ul class="safety-list">${safety.map(([icon, title, text]) => `<li>${icon}<div><h3>${title}</h3><p>${text}</p></div></li>`).join("")}</ul>
      </div>
    </section>

    <section class="wrap section about" id="about">
      <div>
        <h2>About · Built on Stellar</h2>
        <h3>Why Stellar</h3>
        <ul>
          <li>Fees are low enough for a ₹50 gift.</li>
          <li>A Soroban smart contract holds the money.</li>
          <li>Passkey wallets open with a fingerprint or Face ID, through Smart Account Kit.</li>
          <li>Claim fees are sponsored through OpenZeppelin Channels.</li>
        </ul>
        <h3>Who builds it</h3>
        <p>Built by Rohan M D with support from the Stellar India Instawards program.</p>
        <h3>Where it stands</h3>
        <p>A working testnet prototype, not yet audited. Mainnet only after an audit.</p>
        <p class="about-links">
          <a href="${CONTRACT_URL}" target="_blank" rel="noopener">Contract CC36252…YCFV</a>
          <a href="${REPO_URL}" target="_blank" rel="noopener">GitHub</a>
          <span class="muted">X (coming soon)</span>
        </p>
      </div>
      ${aboutScene()}
    </section>
  `;
  root.querySelector("#send-body")!.append(skeleton("Loading the form…", 5));
}
